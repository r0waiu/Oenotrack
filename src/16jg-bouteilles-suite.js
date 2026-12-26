/* ============ BOUTEILLES, SUITE (0.104.0-alpha.1 — audit des opérations, lot 6, seconde partie) ============
   Dégorgement détaillé (bouteilles écartées par motif, liqueur d'expédition par bouteille), transvasage (bouteilles dégorgées puis
   transvasées vers un autre format) avec sa déclaration et son registre, inventaire des bouteilles par lot et par emplacement.
   Données dans la base (rien n'est jamais dérivé ni recalculé dans la base) :
   - dégorgement : op.ecartees = [{ motif, nb, precision? }] (bouteilles écartées, en plus des bouteilles dégorgées op.nb) ;
     op.liqueur = { titreGL?, mlCol? } (liqueur d'expédition : titre et volume par bouteille, simple information) ;
   - transvasage : opération « dégorgement » de sousType 'transvasage' + op.transvasage = { formats [{ format, nb, L }], volAvantL,
     volApresL, heure?, tempC?, pressionBar?, gaz?, declarationId? } — op.nb = bouteilles d'origine vidées, le lot fini reçoit les flacons
     d'arrivée ; une version antérieure y voit un dégorgement ordinaire (bouteilles du format d'origine) ;
   - inventaire des bouteilles : opérations de comportement « casse » (sousType 'inventaire_bouteilles') avec
     op.inventaire = { bouteilles: true, attenduNb, compteNb, ajoutNb?, stade?, place? } (manquant : nb > 0 ; surplus : nb = 0 et ajoutNb),
     et déplacements (étape 'deplacement_bouteilles') quand un même lot manque à un endroit et se retrouve à un autre ;
   - db.declarationsTransvasage : déclarations de transvasement (document expérimental « transvasage »). */

/* ---------- dégorgement : bouteilles écartées ---------- */
const BT_ECART_MOTIFS = [{ id: 'couleuse', label: 'Couleuse (flacon qui a fui)' }, { id: 'pression', label: 'Manque de pression' }, { id: 'depot', label: 'Dépôt resté dans le flacon' },
  { id: 'col', label: 'Défaut du col ou de la bague' }, { id: 'casse', label: 'Cassée au dégorgement' }, { id: 'autre', label: 'Autre motif' }];
const BT_ECARTS_MAX = 12; const BT_ECART_PRECISION_MAX = 120;
const btEcartMotifNom = (id) => (BT_ECART_MOTIFS.find((m) => m.id === id) || {}).label || 'Autre motif';
// lignes saisies → liste gardée avec l'opération ; refus sous le champ de la ligne
function btEcartsNorm(L) {
  const out = []; const vus = new Set(); const S = Array.isArray(L) ? L : [];
  for (let i = 0; i < S.length; i += 1) { const x = S[i]; if (!x || typeof x !== 'object') continue; const vide = !x.motif && !hasNum(x.nb) && !String(x.precision || '').trim(); if (vide) continue;
    if (!x.motif) return { msg: 'Choisissez le motif des flacons écartés.', champ: `ecartees.${i}.motif` };
    const n = num(x.nb); if (!(n > 0) || Math.round(n) !== n) return { msg: 'Indiquez le nombre de flacons écartés (nombre entier).', champ: `ecartees.${i}.nb` };
    const motif = String(x.motif).slice(0, 30); const pr = String(x.precision || '').trim().slice(0, BT_ECART_PRECISION_MAX);
    if (motif === 'autre' && !pr) return { msg: 'Précisez le motif.', champ: `ecartees.${i}.precision` };
    if (vus.has(motif) && motif !== 'autre') return { msg: 'Ce motif est déjà dans la liste.', champ: `ecartees.${i}.motif` }; vus.add(motif);
    out.push({ motif, nb: n, ...(pr ? { precision: pr } : {}) }); }
  if (out.length > BT_ECARTS_MAX) return { msg: `Au plus ${BT_ECARTS_MAX} motifs par dégorgement.`, champ: 'ecartees' };
  return { ecartees: out };
}
const btEcarts = (op) => (op && Array.isArray(op.ecartees) ? op.ecartees.filter((x) => x && typeof x === 'object' && num(x.nb) > 0).map((x) => ({ motif: String(x.motif || 'autre'), nb: Math.round(num(x.nb)), ...(x.precision ? { precision: String(x.precision) } : {}) })) : []);
const btEcartTotal = (op) => sum(btEcarts(op), (x) => x.nb);
// texte d'un registre (en français, comme les autres colonnes de registre)
const btEcartsTexte = (op) => btEcarts(op).map((x) => `${fmt(x.nb)} × ${x.motif === 'autre' && x.precision ? x.precision : btEcartMotifNom(x.motif)}`).join(' ; ');
// part des bouteilles écartées d'un dégorgement (%, sur les bouteilles prises sur lattes)
const btEcartPct = (op) => { const e = btEcartTotal(op); const n = num(op && op.nb) + e; return n > 0 ? e / n * 100 : 0; };

/* ---------- dégorgement : liqueur d'expédition par bouteille ----------
   Dose (g/L de sucre dans la bouteille finie) ⇄ volume de liqueur par bouteille : mL = dose × contenance (mL) ÷ titre de la liqueur (g/L).
   La liqueur remplace le vin perdu au dégorgement : la bouteille finie garde sa contenance (même calcul que les essais de dosage, 0.98). */
const DEG_TITRE_MIN = 100; const DEG_TITRE_MAX = 900; const DEG_ML_MAX = 400; const DEG_RESIDUEL_MAX = 100;
const degLiqueurMl = (doseGL, titreGL, contenanceL) => (num(titreGL) > 0 && hasNum(doseGL) && num(contenanceL) > 0 ? Math.round(num(doseGL) * num(contenanceL) * 1000 / num(titreGL) * 100) / 100 : null);
const degLiqueurDose = (mlCol, titreGL, contenanceL) => (num(titreGL) > 0 && hasNum(mlCol) && num(contenanceL) > 0 ? Math.round(num(mlCol) * num(titreGL) / (num(contenanceL) * 1000) * 100) / 100 : null);
// teneur en sucre du flacon fini : liqueur + sucre résiduel du vin gardé (0.204.0-alpha.1)
const degDoseFinale = (mlCol, titreGL, contenanceL, residuelGL) => { const d = degLiqueurDose(mlCol, titreGL, contenanceL); const r = Math.max(0, num(residuelGL)); return d == null ? null : Math.round((d + r * Math.max(0, 1 - num(mlCol) / (num(contenanceL) * 1000))) * 100) / 100; };
// titre connu d'une liqueur d'expédition (fonte saisie à sa préparation)
function degLiqueurTitre(db, prepId) { if (!prepId) return null; const o = (db.ops || []).find((x) => x && x.type === 'preparation' && x.prepId === prepId); const t = o && o.fonte && num(o.fonte.titreGL); return t > 0 ? t : null; }
// e : { doseGL, mlCol, titreGL, contenanceL, nb } (ce qui est saisi) → { doseGL, mlCol, totalL, deduit: 'ml' | 'dose' | '' }
// 0.110.0-alpha.1 : residuelGL = sucre résiduel du vin avant la liqueur (dernière analyse) ; la dose est la teneur en sucre du vin fini :
// la liqueur n'apporte que la différence. Sans sucre résiduel : comme avant.
// 0.204.0-alpha.1 (audit L4-13) : la liqueur prend la place d'un peu de vin, donc de son sucre résiduel — mL = (dose − résiduel) × contenance ÷ (titre − résiduel)
function degLiqueurCalcul(e) {
  const x = e || {}; const cL = num(x.contenanceL) || 0.75; const t = num(x.titreGL); const nb = num(x.nb); let dose = hasNum(x.doseGL) ? num(x.doseGL) : null; let ml = hasNum(x.mlCol) ? num(x.mlCol) : null; let deduit = '';
  const res = hasNum(x.residuelGL) ? Math.max(0, num(x.residuelGL)) : 0;
  if (t > 0 && dose != null && ml == null) { ml = degLiqueurMl(Math.max(0, dose - res), t > res ? t - res : t, cL); deduit = 'ml'; } else if (t > 0 && ml != null && dose == null) { dose = degDoseFinale(ml, t, cL, res); deduit = 'dose'; }
  return { doseGL: dose, mlCol: ml, totalL: ml != null && nb > 0 ? Math.round(ml * nb) / 1000 : null, deduit, contenanceL: cL };
}
// champs gardés avec l'opération : { liqueur } | { msg, champ }
function degLiqueurNorm(s) {
  const x = s || {}; const o = {};
  if (hasNum(x.titreGL)) { const t = num(x.titreGL); if (t < DEG_TITRE_MIN || t > DEG_TITRE_MAX) return { msg: `Titre de la liqueur attendu entre ${DEG_TITRE_MIN} et ${DEG_TITRE_MAX} g/L.`, champ: 'liqueurTitre' }; o.titreGL = t; }
  if (hasNum(x.mlCol)) { const m = num(x.mlCol); if (m < 0 || m > DEG_ML_MAX) return { msg: `Volume de liqueur par flacon attendu entre 0 et ${DEG_ML_MAX} mL.`, champ: 'liqueurMl' }; o.mlCol = m; }
  if (hasNum(x.residuelGL)) { const r = num(x.residuelGL); if (r < 0 || r > DEG_RESIDUEL_MAX) return { msg: `Sucre résiduel du vin attendu entre 0 et ${DEG_RESIDUEL_MAX} g/L.`, champ: 'liqueurResiduel' }; o.residuelGL = r; } // 0.110.0-alpha.1
  return { liqueur: Object.keys(o).length ? o : null };
}

/* ---------- transvasage ----------
   Relevé du 12/12/2026 dans les cahiers des charges homologués en vigueur (mêmes textes que 16of) — règle commune : « Les vins sont élaborés
   et commercialisés dans les bouteilles à l'intérieur desquelles a été réalisée la prise de mousse, à l'exception des vins vendus dans des
   bouteilles d'un volume inférieur [ou égal] à … ou supérieur [ou égal] à … ». Bornes lues, appellation par appellation, ci-dessous.
   Champagne (arrêté du 31/07/2025) : transvasement autorisé dans l'aire délimitée, en bouteille de moins de 75 cL ou de plus de 150 cL ;
   installation isobare (contre-pression, gaz alimentaire), remplissage à 5 °C au plus ; ch. II, I, 6° : « Le détenteur des lots transvasés
   adresse une déclaration de transvasement à l'organisme de défense et de gestion, au plus tard dans les quarante-huit heures suivant la fin
   de l'opération. Cette déclaration indique le volume avant et après les opérations de transvasement, le type de flacons et, le cas échéant,
   les revendications particulières des produits transvasés. » ; ch. II, II, 3° : registre de transvasement tenu par l'opérateur (date et
   heure du début, maîtrise de la température, maîtrise du tirage isobarométrique, volume avant et après, type de flacons, revendications
   particulières). Aucune déclaration ni registre de transvasement trouvés dans les autres cahiers lus le même jour : le plan de contrôle
   peut en disposer autrement (à vérifier). Le « transvasement dans un récipient d'unification et filtration isobarométrique » des
   méthodes ancestrales (Bugey, Clairette de Die, Gaillac, Limoux) est une autre opération (élimination du dépôt), non traitée ici.
   petit : [contenance en L, borne comprise ?] = bouteilles permises en dessous ; grand : idem au-dessus ; v : version du texte lu. */
const TRANSVASAGE_SOUS_TYPE = 'transvasage';
const TRANSVASAGE_REGLES_RELEVE = '2026-12-12';
const TRANSVASAGE_REGLES = {
  'champagne:champagne': { petit: [0.75, false], grand: [1.5, false], decl: true, registre: true, tempMax: 5, v: 'arrêté du 31 juillet 2025, chapitre I, IX, 3° a) et chapitre II, I, 6° et II, 3°' },
  'bourgogne:bourgogne mousseux': { petit: [0.375, true], grand: [1.5, false], v: 'décret n° 2011-1492 du 9 novembre 2011' },
  'alsace:cremant d\'alsace': { petit: [0.375, false], grand: [1.5, false], v: 'cahier des charges publié au BO Agri du 15 janvier 2026' },
  'bordeaux:cremant de bordeaux': { petit: [0.375, false], grand: [3, true], v: 'arrêté du 4 juin 2026' },
  'bourgogne:cremant de bourgogne': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 2 septembre 2026' },
  'rhone:cremant de die': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 9 décembre 2024' },
  'languedoc:cremant de limoux': { petit: [0.375, true], grand: [1.5, false], v: 'cahier des charges publié au BO Agri du 19 octobre 2017' },
  'loire:cremant de loire': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 8 juin 2026' },
  'jura_savoie:cremant du jura': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 21 octobre 2019' },
  'loire:montlouis-sur-loire': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 27 octobre 2026' },
  'rhone:saint-peray': { petit: [0.375, true], grand: [1.5, false], v: 'cahier des charges publié au BO Agri du 7 août 2025' },
  'loire:saumur': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 13 mai 2026' },
  'loire:touraine': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 1er septembre 2025' },
  'jura_savoie:vin de savoie / savoie': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 14 juin 2023' },
  'loire:vouvray': { petit: [0.375, true], grand: [1.5, false], v: 'arrêté du 29 novembre 2023' },
};
const TRANSVASAGE_DELAI_H = 48; const TRANSVASAGE_FORMATS_MAX = 8;
const estTransvasage = (op) => !!op && op.type === 'degorgement' && op.sousType === TRANSVASAGE_SOUS_TYPE;
const transvasageFormats = (op) => (op && op.transvasage && Array.isArray(op.transvasage.formats) ? op.transvasage.formats.filter((x) => x && num(x.nb) > 0).map((x) => ({ format: x.format || 'bouteille', nb: Math.round(num(x.nb)), L: num(x.L) || (tirageFormat(x.format) || {}).L || 0.75, ...(hasNum(x.mlCol) ? { mlCol: num(x.mlCol) } : {}) })) : []);
const transvasageVolApres = (op) => sum(transvasageFormats(op), (x) => x.nb * x.L);
const transvasageNbApres = (op) => sum(transvasageFormats(op), (x) => x.nb);
const transvasageFlaconsTexte = (F) => (F || []).map((x) => `${fmt(x.nb)} × ${(tirageFormat(x.format) || {}).label || 'Autre format'}`).join(' · ');
// un format est-il permis par une règle ? (true | false)
const transvasageFormatPermis = (r, L) => { if (!r) return true; const l = num(L); const p = r.petit; const g = r.grand; return (p && (p[1] ? l <= p[0] + 1e-9 : l < p[0] - 1e-9)) || (g && (g[1] ? l >= g[0] - 1e-9 : l > g[0] + 1e-9)) || false; };
// règles des appellations de lots : { regles [{ label, refId, r }], decl, registre, tempMax, sans [labels], appellations }
function transvasageRegle(db, R, lotIds) {
  const A = remiseAppellations(db, R, lotIds); const avec = A.filter((a) => TRANSVASAGE_REGLES[a.refId]).map((a) => ({ label: a.label, refId: a.refId, r: TRANSVASAGE_REGLES[a.refId] }));
  const t = avec.map((x) => x.r.tempMax).filter((x) => hasNum(x));
  return { regles: avec, decl: avec.some((x) => x.r.decl), registre: avec.some((x) => x.r.registre), tempMax: t.length ? Math.min(...t) : null, sans: A.filter((a) => !TRANSVASAGE_REGLES[a.refId]).map((a) => a.label), appellations: A.map((a) => a.label),
    textes: avec.map((x) => ({ label: x.label, v: x.r.v })) };
}
// bornes d'une règle en clair : phrase entière (quatre formes, pour rester traduisible)
function transvasageBornesTexte(label, r) {
  const cl = (l) => `${fmt(Math.round(l * 1000) / 10)} cL`; const p = cl(r.petit[0]); const g = cl(r.grand[0]);
  if (r.petit[1] && r.grand[1]) return `Cahier des charges « ${label} » : transvasement permis vers des flacons de ${p} au plus ou de ${g} au moins.`;
  if (r.petit[1]) return `Cahier des charges « ${label} » : transvasement permis vers des flacons de ${p} au plus ou de plus de ${g}.`;
  if (r.grand[1]) return `Cahier des charges « ${label} » : transvasement permis vers des flacons de moins de ${p} ou de ${g} au moins.`;
  return `Cahier des charges « ${label} » : transvasement permis vers des flacons de moins de ${p} ou de plus de ${g}.`;
}
// alertes non bloquantes d'un transvasage : format d'arrivée hors du cahier des charges, température de remplissage
function transvasageAlertes(db, R, lotId, formats, tempC) {
  const out = []; const rg = transvasageRegle(db, R, [lotId]);
  rg.regles.forEach((x) => { const hors = uniq((formats || []).filter((f) => num(f.nb) > 0 && !transvasageFormatPermis(x.r, num(f.L) || (tirageFormat(f.format) || {}).L || 0.75)).map((f) => (tirageFormat(f.format) || {}).label || 'Autre format'));
    hors.forEach((nom) => out.push({ type: 'format', msg: `Le format « ${nom} » n’est pas un format de transvasement prévu par le cahier des charges « ${x.label} ».` })); });
  if (hasNum(tempC) && hasNum(rg.tempMax) && num(tempC) > rg.tempMax + 1e-9) out.push({ type: 'temp', msg: `Température de remplissage au-dessus de ${fmt(rg.tempMax)} °C (cahier des charges).` });
  return out;
}
// s (formulaire) → { transvasage } | { msg, champ } ; avantL = volume des bouteilles vidées, liqueurL = liqueur d'expédition ajoutée
function transvasageSpec(s, avantL, liqueurL) {
  const x = s || {}; const F = []; const S = Array.isArray(x.formats) ? x.formats : [];
  for (let i = 0; i < S.length; i += 1) { const f = S[i]; if (!f || (!hasNum(f.nb) && !f.format)) continue; if (!hasNum(f.nb)) continue; const n = num(f.nb);
    if (!(n > 0) || Math.round(n) !== n) return { msg: 'Indiquez le nombre de flacons remplis (nombre entier).', champ: `transvasage.formats.${i}.nb` };
    const L = num(f.L) || (tirageFormat(f.format) || {}).L; if (!(L > 0)) return { msg: 'Format du flacon inconnu.', champ: `transvasage.formats.${i}.format` };
    if (F.some((y) => y.format === f.format)) return { msg: 'Ce format est déjà dans la liste.', champ: `transvasage.formats.${i}.format` };
    if (hasNum(f.mlCol) && (num(f.mlCol) < 0 || num(f.mlCol) > DEG_ML_MAX)) return { msg: `Volume de liqueur par flacon attendu entre 0 et ${DEG_ML_MAX} mL.`, champ: `transvasage.formats.${i}.mlCol` };
    F.push({ format: f.format || 'bouteille', nb: n, L, ...(hasNum(f.mlCol) ? { mlCol: num(f.mlCol) } : {}) }); }
  if (!F.length) return { msg: 'Indiquez les flacons remplis (format et nombre).', champ: 'transvasage.formats' };
  if (F.length > TRANSVASAGE_FORMATS_MAX) return { msg: `Au plus ${TRANSVASAGE_FORMATS_MAX} formats par transvasage.`, champ: 'transvasage.formats' };
  const apres = sum(F, (f) => f.nb * f.L); const dispo = num(avantL) + num(liqueurL);
  if (num(avantL) > 0 && apres > dispo + VOL_TOLERANCE_L) return { msg: `Le volume des flacons remplis (${fmtL(apres)}) dépasse celui des flacons vidés et de la liqueur (${fmtL(dispo)}).`, champ: 'transvasage.formats' };
  const o = { formats: F, volAvantL: Math.round(num(avantL) * 1000) / 1000, volApresL: Math.round(apres * 1000) / 1000 };
  const h = String(x.heure || '').trim(); if (h) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) return { msg: 'Heure attendue sous la forme 08:30.', champ: 'transvasage.heure' }; o.heure = h; }
  if (hasNum(x.tempC)) { const t = num(x.tempC); if (t < -5 || t > 30) return { msg: 'Température de remplissage attendue entre −5 et 30 °C.', champ: 'transvasage.tempC' }; o.tempC = t; }
  if (hasNum(x.pressionBar)) { const p = num(x.pressionBar); if (p < 0 || p > 12) return { msg: 'Contre-pression attendue entre 0 et 12 bar.', champ: 'transvasage.pressionBar' }; o.pressionBar = p; }
  const g = String(x.gaz || '').trim().slice(0, 60); if (g) o.gaz = g; if (x.declarationId) o.declarationId = String(x.declarationId);
  return { transvasage: o };
}
// état du formulaire d'un transvasage enregistré
function transvasageVersForm(op) { const T = (op && op.transvasage) || {}; return { formats: transvasageFormats(op).map((x) => ({ format: x.format, nb: String(x.nb), ...(hasNum(x.mlCol) ? { mlCol: String(x.mlCol).replace('.', ',') } : {}) })), heure: T.heure || '', tempC: hasNum(T.tempC) ? String(T.tempC).replace('.', ',') : '', pressionBar: hasNum(T.pressionBar) ? String(T.pressionBar).replace('.', ',') : '', gaz: T.gaz || '', declarationId: T.declarationId || '' }; }
const transvasages = (db) => (db.ops || []).filter(estTransvasage);
// une version antérieure qui corrige un transvasage réécrit son lot fini avec les bouteilles vidées (elle y voit un dégorgement) : à
// l'ouverture, le nombre, les formats et la contenance du lot fini sont remis d'après l'opération (objets remplacés, jamais modifiés)
function transvasageFinisReparer(db) {
  if (!db || !Array.isArray(db.lotsFinis) || !Array.isArray(db.ops)) return db; const T = db.ops.filter((o) => estTransvasage(o) && o.lotFiniId && !finiApports(db, o.lotFiniId).length); if (!T.length) return db; // 0.165.0-alpha.1 : un lot fini qui reçoit d'autres transvasages est recalculé par finisApportsRecaler
  const par = new Map(T.map((o) => [o.lotFiniId, o])); let change = false;
  const L = db.lotsFinis.map((f) => { const o = f && par.get(f.id); if (!o) return f; const F = transvasageFormats(o); const n = sum(F, (x) => x.nb); if (!(n > 0)) return f; const vb = Math.round(sum(F, (x) => x.nb * x.L) / n * 1e6) / 1e6;
    if (f.nb === n && f.transvasage === true && f.volBouteilleL === vb && JSON.stringify(f.formats) === JSON.stringify(F)) return f; change = true; return { ...f, nb: n, formats: F, volBouteilleL: vb, transvasage: true }; });
  if (change) db.lotsFinis = L; return db;
}
// registre de transvasement (rubriques du cahier des charges de l'AOC Champagne, ch. II, II, 3°) : une ligne par opération
const TRANSVASAGE_REGISTRE_ENTETES = ['Date', 'Heure du début', 'Lot fini', 'Lot de tirage', 'Flacons vidés', 'Volume avant (L)', 'Flacons remplis', 'Volume après (L)', 'Température de remplissage (°C)', 'Contre-pression (bar)', 'Gaz de contre-pression', 'Revendications particulières', 'Opérateurs'];
function transvasageRegistre(db, R, ok) {
  const opr = (o) => (Array.isArray(o.operateurs) ? o.operateurs : []).map((id) => ((db.operateurs || []).find((x) => x.id === id) || {}).nom || '').filter(Boolean).join(', ');
  return transvasages(db).filter((o) => !ok || ok(o.date)).sort((a, b) => String(a.date).localeCompare(String(b.date)) || num(a.seq) - num(b.seq)).map((o) => { const T = o.transvasage || {}; const fini = (db.lotsFinis || []).find((f) => f && f.id === opFiniId(o)) || {}; const lot = (R && R.lots && R.lots[o.sourceLotId]) || lotById(db, o.sourceLotId) || {};
    let rev = []; try { rev = declRevendicationsLot(db, R, o.sourceLotId) || []; } catch (e) { rev = []; }
    return [o.date, T.heure || o.heure || '', fini.code || (o.lotFiniSpec || {}).code || '', lot.code || '', `${fmt(o.nb)}${o.format ? ` × ${(tirageFormat(o.format) || {}).label || 'Autre format'}` : ''}`, hasNum(T.volAvantL) ? r2(T.volAvantL) : '', transvasageFlaconsTexte(transvasageFormats(o)), r2(transvasageVolApres(o)), hasNum(T.tempC) ? T.tempC : '', hasNum(T.pressionBar) ? T.pressionBar : '', T.gaz || '', rev.join(', '), opr(o)]; });
}

/* ---------- déclaration de transvasement ---------- */
const declTransvs = (db) => (Array.isArray(db && db.declarationsTransvasage) ? db.declarationsTransvasage.filter((d) => d && d.id) : []);
const declTransvDe = (db, id) => declTransvs(db).find((d) => d.id === id) || null;
// lignes proposées d'après des opérations de transvasage (une par opération)
function declTransvLignes(db, R, opIds) {
  return uniq(opIds || []).map((id) => (db.ops || []).find((o) => o && o.id === id)).filter(estTransvasage).map((o, i) => { const T = o.transvasage || {}; const lot = (R && R.lots && R.lots[o.sourceLotId]) || lotById(db, o.sourceLotId) || {}; const fini = (db.lotsFinis || []).find((f) => f && f.id === opFiniId(o)) || {};
    let rev = []; try { rev = declRevendicationsLot(db, R, o.sourceLotId) || []; } catch (e) { rev = []; } const A = remiseAppellations(db, R, [o.sourceLotId]);
    const mill = typeof effMillesimeRevendique === 'function' ? effMillesimeRevendique(db, R, o.sourceLotId) : false;
    return { id: `l${i + 1}`, opId: o.id, lotId: o.sourceLotId || '', ...(opFiniId(o) ? { finiId: opFiniId(o) } : {}), code: fini.code || (o.lotFiniSpec || {}).code || lot.code || '', date: o.date, nature: A.map((a) => a.label).join(' / '),
      qualite: [fini.designation && fini.designation !== fini.code ? fini.designation : '', couleurLabel(db, lot.couleur)].filter(Boolean).join(' · '), millesime: mill && lot.millesime && lot.millesime !== 'NV' ? String(lot.millesime) : '',
      volAvantL: hasNum(T.volAvantL) ? num(T.volAvantL) : 0, volApresL: Math.round(transvasageVolApres(o) * 1000) / 1000, flacons: transvasageFlaconsTexte(transvasageFormats(o)), revendications: rev.join(', ') }; });
}
function declTransvLignesNorm(L) {
  const out = []; for (const [i, x] of (Array.isArray(L) ? L : []).entries()) { if (!x || typeof x !== 'object') continue; const av = num(x.volAvantL); const ap = num(x.volApresL);
    if (!String(x.nature || '').trim() && !String(x.flacons || '').trim() && !(av > 0) && !(ap > 0)) continue;
    if (!(av > 0)) return { msg: 'Indiquez le volume avant le transvasement.', champ: `lignes.${i}.volAvantL` }; if (!(ap > 0)) return { msg: 'Indiquez le volume après le transvasement.', champ: `lignes.${i}.volApresL` };
    if (!String(x.flacons || '').trim()) return { msg: 'Indiquez le type de flacons.', champ: `lignes.${i}.flacons` };
    out.push({ id: x.id || `l${out.length + 1}`, ...(x.opId ? { opId: x.opId } : {}), ...(x.lotId ? { lotId: x.lotId } : {}), ...(x.finiId ? { finiId: x.finiId } : {}), code: String(x.code || '').slice(0, 60), ...(isoValide(x.date) ? { date: x.date } : {}),
      nature: String(x.nature || '').trim().slice(0, 120), qualite: String(x.qualite || '').trim().slice(0, 160), millesime: String(x.millesime || '').trim().slice(0, 20), volAvantL: av, volApresL: ap, flacons: String(x.flacons).trim().slice(0, 200), revendications: String(x.revendications || '').trim().slice(0, 200) }); }
  return { lignes: out };
}
function declTransvSave(db, s, id, uid) {
  const old = id ? declTransvDe(db, id) : null; if (id && !old) return fail('Déclaration introuvable.'); if (old && old.statut === 'deposee') return fail('Cette déclaration est déposée : rouvrez-la pour la modifier.');
  if (!isoValide(s.dateFin)) return fail('Indiquez la date de fin de l’opération.', { champ: 'dateFin' }); const d0 = isoValide(s.dateDebut) ? s.dateDebut : s.dateFin; if (d0 > s.dateFin) return fail('La date de début est après la date de fin.', { champ: 'dateDebut' });
  const hf = String(s.heureFin || '').trim(); if (hf && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hf)) return fail('Heure attendue sous la forme 08:30.', { champ: 'heureFin' });
  const n = declTransvLignesNorm(s.lignes); if (n.msg) return fail(n.msg, { champ: n.champ }); if (!n.lignes.length) return fail('Ajoutez au moins une ligne (un lot transvasé par ligne).', { champ: 'lignes' });
  if (!Array.isArray(db.declarationsTransvasage)) db.declarationsTransvasage = [];
  const maintenant = new Date().toISOString(); const t = (k, m) => String((s[k] !== undefined ? s[k] : old ? old[k] : '') || '').trim().slice(0, m);
  const champs = { date: isoValide(s.date) ? s.date : (old && old.date) || todayISO(), dateDebut: d0, dateFin: s.dateFin, heureFin: hf, lignes: n.lignes, opIds: uniq(n.lignes.map((x) => x.opId).filter(Boolean)), faitA: t('faitA', 80), signataire: t('signataire', 120), qualiteSignataire: t('qualiteSignataire', 80), notes: t('notes', 400),
    ...(s.declarant && typeof s.declarant === 'object' ? { declarant: Object.fromEntries(['nom', 'adresse', 'telephone', 'mobile', 'evv', 'accise', 'civc'].map((k) => [k, String(s.declarant[k] || '').trim().slice(0, 200)])) } : old && old.declarant ? { declarant: old.declarant } : {}) };
  if (old) { Object.assign(old, champs, { maj: maintenant, majPar: uid || '' }); return okr({ id: old.id }); }
  const an = yearOf(champs.dateFin); const no = declTransvs(db).filter((d) => String(d.numero || '').startsWith(`TV-${an}-`)).reduce((m, d) => Math.max(m, +String(d.numero).split('-')[2] || 0), 0) + 1;
  const d = { id: nid(db, 'dtv'), numero: `TV-${an}-${pad(no)}`, ...champs, statut: 'brouillon', par: uid || '', le: maintenant };
  db.declarationsTransvasage.push(d); return okr({ id: d.id });
}
// délai après la fin de l'opération, à un instant donné : { heures (depuis la fin), tard (plus de 48 h), reste (heures restantes) }
function declTransvDelai(d, maintenant) {
  if (!d || !isoValide(d.dateFin)) return null; const h = /^\d\d:\d\d$/.test(d.heureFin || '') ? d.heureFin : '18:00';
  const t0 = new Date(`${d.dateFin}T${h}:00`).getTime(); const t1 = maintenant ? new Date(maintenant).getTime() : Date.now(); const heures = (t1 - t0) / 3600000;
  return { heures, tard: heures > TRANSVASAGE_DELAI_H, reste: TRANSVASAGE_DELAI_H - heures };
}
function declTransvDeposer(db, id, s, uid) {
  const d = declTransvDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee') return fail('Déclaration déjà déposée.');
  const le = isoValide(s && s.deposeLe) ? s.deposeLe : todayISO(); if (le > todayISO()) return fail('La date du dépôt ne peut pas être dans le futur.', { champ: 'deposeLe' });
  const dec = d.declarant && d.declarant.nom ? d.declarant : declRemiseDeclarant(db); if (!String(dec.nom || '').trim()) return fail('Indiquez le nom ou la raison sociale du déclarant (Paramètres › Société & opérateurs).', { champ: 'declarant' });
  d.statut = 'deposee'; d.deposeLe = le; d.deposePar = uid || ''; d.reference = String((s && s.reference) || '').trim().slice(0, 80); d.instantane = { declarant: dec, lignes: clone(d.lignes), dateDebut: d.dateDebut, dateFin: d.dateFin, le: new Date().toISOString() };
  return okr();
}
function declTransvRouvrir(db, id, motif, uid) {
  const d = declTransvDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut !== 'deposee') return fail('Cette déclaration n’est pas déposée.');
  const m = String(motif || '').trim(); if (!m) return fail('Indiquez le motif de la réouverture.', { champ: 'motif' });
  d.historique = [...(Array.isArray(d.historique) ? d.historique : []), { deposeLe: d.deposeLe, reference: d.reference || '', instantane: d.instantane || null, rouvertLe: new Date().toISOString(), motif: m.slice(0, 300), par: uid || '' }];
  d.statut = 'brouillon'; delete d.deposeLe; delete d.instantane; delete d.reference; return okr();
}
function declTransvDelete(db, id) {
  const d = declTransvDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee' || (Array.isArray(d.historique) && d.historique.length)) return fail('Une déclaration déposée ne se supprime pas (elle peut être rouverte).');
  db.declarationsTransvasage = db.declarationsTransvasage.filter((x) => x && x.id !== id); return okr();
}
// transvasages sans déclaration (brouillon ou déposée) qui les cite — rappel, jamais un refus
const transvasagesSansDeclaration = (db) => transvasages(db).filter((o) => !declTransvs(db).some((d) => (d.opIds || []).includes(o.id) || (o.transvasage && o.transvasage.declarationId === d.id)));
// destinataires à écrire sur le document
function declTransvDestinataires(regle) { return regle && regle.decl ? ['à l’organisme de défense et de gestion, au plus tard quarante-huit heures après la fin de l’opération'] : ['à l’organisme de contrôle de l’appellation, selon son plan de contrôle']; }

/* ---------- inventaire des bouteilles : par lot et par emplacement, seuls les écarts sont enregistrés ---------- */
const BT_INVENTAIRE_SOUS_TYPE = 'inventaire_bouteilles'; const BT_INVENTAIRE_MAX = 400;
const btInventaireCle = (x) => [x.lotId, x.format || '', x.stade || '', x.place || ''].join('|') + (x.cond ? `|${btRangCle(x)}` : ''); // 0.148.0-alpha.1 : une ligne par rangement (pupitre, caisses) au même emplacement
// lignes attendues à la date de l'état rejoué : un tas par ligne (lot, format, stade, emplacement), rangées par emplacement puis par lot
function btInventaireLignes(db, R, o) {
  const lots = o && Array.isArray(o.lotIds) && o.lotIds.length ? new Set(o.lotIds) : null; const out = [];
  btLots(R).forEach((t) => { if (lots && !lots.has(t.lotId)) return; const lot = (R.lots || {})[t.lotId] || lotById(db, t.lotId) || {};
    btTas(t).forEach((c) => { const x = { lotId: t.lotId, format: c.format || '', stade: c.stade || '', place: c.place || '', ...btRangChamps(c) }; out.push({ ...x, cle: btInventaireCle(x), code: lot.code || '', chemin: c.place ? emplacementChemin(db, c.place) : '', rang: btTasRangTexte(db, c), caisses: btTasCaisses(c), attendu: c.nb }); }); });
  if (!(o && o.sansFinis) && typeof finiInventaireLignes === 'function') { const rg0 = btRangs(db); const F = [...finiInventaireLignes(db, R, o), ...habInventaireLignes(db, R, o)]; /* 0.165.0-alpha.1 : lots habillés et cartons en stock */ return [...out.sort((a, b) => frCompareNum(a.chemin || '\uffff', b.chemin || '\uffff') || frCompareNum(a.code, b.code) || (hasNum(rg0[a.stade]) ? rg0[a.stade] : -1) - (hasNum(rg0[b.stade]) ? rg0[b.stade] : -1) || String(a.format).localeCompare(String(b.format))), ...F]; } // 0.105.0-alpha.1 : lots finis (flacons dégorgés ou mis, non habillés) après les lots sur lattes
  const rg = btRangs(db); return out.sort((a, b) => frCompareNum(a.chemin || '\uffff', b.chemin || '\uffff') || frCompareNum(a.code, b.code) || (hasNum(rg[a.stade]) ? rg[a.stade] : -1) - (hasNum(rg[b.stade]) ? rg[b.stade] : -1) || String(a.format).localeCompare(String(b.format)));
}
// comptes saisis ({ clé: texte }) et lignes ajoutées (bouteilles trouvées là où l'on n'en attendait pas) → écarts, puis mouvements à enregistrer
function btInventaireEcarts(db, R, lignes, comptes, plus) {
  const erreurs = []; const E = []; let comptees = 0; const vues = new Set((lignes || []).map((l) => l.cle));
  (lignes || []).forEach((l) => { const lu = habCompteLire(l, (comptes || {})[l.cle]); if (lu.vide) return; const n = lu.n; // 0.165.0-alpha.1 : cartons pleins + flacons à l'unité
    if (lu.erreur) { erreurs.push({ cle: l.cle, msg: 'Nombre de flacons compté invalide (nombre entier).' }); return; }
    comptees += 1; if (n !== l.attendu) E.push({ ...l, compte: n, ecart: n - l.attendu }); });
  (Array.isArray(plus) ? plus : []).forEach((p, i) => { if (!p || (!p.lotId && !hasNum(p.nb))) return; const ch = `plus.${i}`;
    if (!p.lotId) { erreurs.push({ cle: `${ch}.lotId`, msg: 'Choisissez le lot des flacons trouvés.' }); return; } const t = (R.tir || {})[p.lotId]; if (!t) { erreurs.push({ cle: `${ch}.lotId`, msg: 'Lot de flacons introuvable à cette date.' }); return; }
    const n = num(p.nb); if (!(n > 0) || Math.round(n) !== n) { erreurs.push({ cle: `${ch}.nb`, msg: 'Indiquez le nombre de flacons trouvés (nombre entier).' }); return; }
    const place = btPlaceChamp(p.place) || ''; if (place && !emplacementDe(db, place)) { erreurs.push({ cle: `${ch}.place`, msg: 'Emplacement introuvable.' }); return; }
    const fm = p.format || tirFormatDe(t, '') || ''; const stade = p.stade || btStadeLot(t, btRangs(db)) || ((R.lots || {})[p.lotId] || {}).stade || '';
    const g = p.rang ? btParRangement(db, t).find((y) => y.cle === p.rang) : null; if (p.rang && !g) { erreurs.push({ cle: `${ch}.rang`, msg: 'Rangement inconnu pour ce lot.' }); return; } // 0.148.0-alpha.1 : rangement des flacons trouvés
    const x = { lotId: p.lotId, format: fm, stade, place, ...btRangChamps(g) }; const cle = btInventaireCle(x);
    if (vues.has(cle)) { erreurs.push({ cle: `${ch}.lotId`, msg: 'Ces flacons sont déjà dans la liste : corrigez le nombre compté de leur ligne.' }); return; } vues.add(cle);
    comptees += 1; E.push({ ...x, cle, code: ((R.lots || {})[p.lotId] || lotById(db, p.lotId) || {}).code || '', chemin: place ? emplacementChemin(db, place) : '', attendu: 0, compte: n, ecart: n, ajoute: true }); });
  // un même lot (même format, même stade) qui manque à un endroit et se retrouve à un autre : déplacement, pas une perte et un gain
  const dep = []; const reste = E.map((e) => ({ ...e, r: e.ecart })); const g = {}; reste.forEach((e) => { const k = e.hab ? e.cle : e.fini ? `fini|${e.finiId}` : [e.lotId, e.format, e.stade, btRangCle(e)].join('|'); (g[k] = g[k] || []).push(e); }); // 0.148.0-alpha.1 : un déplacement garde le rangement
  Object.values(g).forEach((G) => { const moins = G.filter((e) => e.r < 0); const pl = G.filter((e) => e.r > 0);
    moins.forEach((m) => pl.forEach((p) => { const n = Math.min(-m.r, p.r); if (n > 0) { dep.push({ lotId: m.lotId, format: m.format, stade: m.stade, de: m.place, vers: p.place, nb: n, code: m.code, ...btRangChamps(m) }); m.r += n; p.r -= n; } })); });
  const FI = (e) => (e.hab ? { fini: true, finiId: e.finiId, habId: e.habId } : e.fini ? { fini: true, finiId: e.finiId } : {}); // 0.105.0-alpha.1 : écart d'un lot fini
  const manquants = reste.filter((e) => e.r < 0).map((e) => ({ lotId: e.lotId, format: e.format, stade: e.stade, place: e.place, nb: -e.r, attendu: e.attendu, compte: e.compte, code: e.code, ...btRangChamps(e), ...FI(e) }));
  const surplus = reste.filter((e) => e.r > 0).map((e) => ({ lotId: e.lotId, format: e.format, stade: e.stade, place: e.place, nb: e.r, attendu: e.attendu, compte: e.compte, code: e.code, ...btRangChamps(e), ...FI(e) }));
  return { ecarts: E, deplacements: dep, manquants, surplus, comptees, erreurs, n: dep.length + manquants.length + surplus.length,
    bilan: { manquant: sum(manquants, (x) => x.nb), surplus: sum(surplus, (x) => x.nb), deplace: sum(dep, (x) => x.nb) } };
}
// s : { date, comptes, plus, lotIds, operateurs, notes } → opérations réunies en une saisie groupée (rien si aucun écart)
function btInventaireEnregistrer(db, s, opts) {
  const x = s || {}; if (!isoValide(x.date)) return fail('Choisissez la date de l’inventaire.', { champ: 'date' });
  const R = getR(db, x.date); const L = btInventaireLignes(db, R, { lotIds: x.lotIds }); if (L.length > BT_INVENTAIRE_MAX) return fail(`Au plus ${BT_INVENTAIRE_MAX} lignes par inventaire : choisissez des lots.`);
  const r = btInventaireEcarts(db, R, L, x.comptes, x.plus); if (r.erreurs.length) return fail(r.erreurs[0].msg, { champ: /^plus\./.test(r.erreurs[0].cle) ? r.erreurs[0].cle : `comptes.${r.erreurs[0].cle}` });
  const CV = btInventaireCaissesComptes(db, x.caisses); if (CV.msg) return fail(CV.msg, { champ: CV.champ }); // 0.148.0-alpha.1 : caisses vides comptées dans la même fiche
  if (!r.comptees && !CV.n) return fail('Saisissez le nombre compté d’au moins une ligne.', { champ: 'comptes' });
  const caissesApres = (ids) => { if (!CV.n) return okr({ ids, n: ids.length, comptees: r.comptees, bilan: r.bilan, caisses: 0 }); const rc = caissesInventaire(db, getR({ ...db }, x.date), { date: x.date, comptes: CV.comptes, motif: 'Inventaire des flacons et des caisses' }, (opts && opts.par) || '', opts && opts.maintenant); if (!rc.ok) return rc; return okr({ ids, n: ids.length, comptees: r.comptees, bilan: r.bilan, caisses: rc.n }); };
  if (!r.n) return caissesApres([]);
  const qui = Array.isArray(x.operateurs) ? x.operateurs.filter(Boolean) : []; const note = `Inventaire des flacons${String(x.notes || '').trim() ? ` — ${String(x.notes).trim().slice(0, 200)}` : ''}`;
  const base = { date: x.date, notes: note, ...(qui.length ? { operateurs: qui } : {}), groupe: { action: btMultiAction('casse', BT_INVENTAIRE_SOUS_TYPE), inventaire: true } }; const pc = (p) => p || BT_SANS_PLACE;
  const lignes = [
    ...r.deplacements.map((d) => ({ titre: d.code, spec: { ...base, type: 'etape', sousType: 'deplacement_bouteilles', lotId: d.lotId, nb: d.nb, ...(d.format ? { format: d.format } : {}), ...(d.stade ? { deStade: d.stade } : {}), dePlace: pc(d.de), versPlace: pc(d.vers), ...(d.cond ? btRangVersOp(d) : {}), inventaire: { bouteilles: true, deplaceNb: d.nb } } })),
    ...r.manquants.filter((m) => m.fini).map((m) => ({ titre: m.code, spec: { ...base, type: 'casse', sousType: BT_INVENTAIRE_SOUS_TYPE, finiId: m.finiId, ...(m.habId ? { habId: m.habId } : {}), sourceLotId: '', nb: m.nb, ...(m.format ? { format: m.format } : {}), sortie: { nature: 'inventaire' }, motif: 'Manquant constaté à l’inventaire', inventaire: { bouteilles: true, attenduNb: m.attendu, compteNb: m.compte } } })),
    ...r.surplus.filter((p) => p.fini).map((p) => ({ titre: p.code, spec: { ...base, type: 'casse', sousType: BT_INVENTAIRE_SOUS_TYPE, finiId: p.finiId, ...(p.habId ? { habId: p.habId } : {}), sourceLotId: '', nb: 0, ...(p.format ? { format: p.format } : {}), motif: 'Excédent constaté à l’inventaire', inventaire: { bouteilles: true, attenduNb: p.attendu, compteNb: p.compte, ajoutNb: p.nb } } })),
    ...r.manquants.filter((m) => !m.fini).map((m) => ({ titre: m.code, spec: { ...base, type: 'casse', sousType: BT_INVENTAIRE_SOUS_TYPE, sourceLotId: m.lotId, nb: m.nb, ...(m.format ? { format: m.format } : {}), ...(m.stade ? { deStade: m.stade } : {}), dePlace: pc(m.place), ...(m.cond ? btRangVersOp(m) : {}), sortie: { nature: 'inventaire' }, motif: 'Manquant constaté à l’inventaire', inventaire: { bouteilles: true, attenduNb: m.attendu, compteNb: m.compte } } })),
    ...r.surplus.filter((p) => !p.fini).map((p) => ({ titre: p.code, spec: { ...base, type: 'casse', sousType: BT_INVENTAIRE_SOUS_TYPE, sourceLotId: p.lotId, nb: 0, ...(p.format ? { format: p.format } : {}), motif: 'Excédent constaté à l’inventaire', inventaire: { bouteilles: true, attenduNb: p.attendu, compteNb: p.compte, ajoutNb: p.nb, stade: p.stade || '', place: p.place || '', ...(p.cond ? { rang: btRangChamps(p) } : {}) } } })),
  ];
  const gid = groupeNouvelId(db); const r1 = opsGroupeEnregistrer(db, gid, lignes, [], opts); if (!r1.ok) return r1;
  const rc = caissesApres(r1.ids); if (!rc.ok) return rc; return okr({ ...rc, gid });
}
// caisses vides comptées dans la fiche de l'inventaire des flacons (suivi des caisses actif) : { refId: texte } → { comptes, n } | { msg, champ }
function btInventaireCaissesComptes(db, C) {
  const comptes = {}; let n = 0; if (!C || typeof C !== 'object') return { comptes, n };
  if (Object.keys(C).some((k) => String(C[k] == null ? '' : C[k]).trim() !== '') && !caissesActif(db)) return { msg: 'Le suivi des caisses n’est pas activé.', champ: 'caisses' };
  for (const k of Object.keys(C)) { const v = C[k]; if (v === '' || v === null || v === undefined || String(v).trim() === '') continue; if (!caisseRefDe(db, k)) return { msg: 'Référence de caisse introuvable.', champ: `caisses.${k}` };
    const c = caisseEntier(v); if (c === null || !(c >= 0 && c <= CAISSES_NB_MAX)) return { msg: 'Indiquez un nombre entier de caisses vides.', champ: `caisses.${k}` }; comptes[k] = c; n += 1; }
  return { comptes, n };
}
const btInventaireAjout = (op) => (op && op.type === 'casse' && !op.finiId && op.inventaire && op.inventaire.bouteilles && num(op.inventaire.ajoutNb) > 0 ? Math.round(num(op.inventaire.ajoutNb)) : 0);

/* ---------- « Valider et saisir le lot suivant » : ce qu'un dégorgement garde pour le suivant ---------- */
// f : état du formulaire validé → préréglage du dégorgement suivant (date, opérateurs, liqueur, dosage, matières sèches sans quantité, méthode)
function degSuivantPreset(f) {
  const x = f || {}; const o = { date: x.date, operateurs: Array.isArray(x.operateurs) ? [...x.operateurs] : [] };
  if (x.heure) o.heure = x.heure; if (hasNum(x.dosageGL)) o.dosageGL = x.dosageGL; if (x.mentionVisee) o.mentionVisee = x.mentionVisee; /* 0.111.0-alpha.1 */ if (hasNum(x.liqueurTitre)) o.liqueurTitre = x.liqueurTitre; if (hasNum(x.liqueurMl)) o.liqueurMl = x.liqueurMl;
  if (Array.isArray(x.prepUses)) o.prepUses = x.prepUses.filter((u) => u && u.prepId).map((u) => ({ prepId: u.prepId, volL: '' }));
  if (Array.isArray(x.lignes)) o.lignes = x.lignes.filter((l) => l && l.produitId).map((l) => ({ ...l, qty: '' }));
  if (x.champs && typeof x.champs === 'object') o.champs = { ...x.champs }; if (x.sousType) o.sousType = x.sousType;
  if (Array.isArray(x.equipementIds) && x.equipementIds.length) o.equipementIds = [...x.equipementIds]; // 0.115.0-alpha.1 : même matériel pour le lot suivant
  if (x.transvasage && typeof x.transvasage === 'object') o.transvasage = { formats: (x.transvasage.formats || []).map((y) => ({ format: y.format, nb: '' })), heure: '', tempC: x.transvasage.tempC || '', pressionBar: x.transvasage.pressionBar || '', gaz: x.transvasage.gaz || '', declarationId: '' };
  return o;
}
// mise en bouteille : réglages du chantier gardés pour le lot suivant (bouchage, filtration, gaz, formats sans nombre, fournitures sans quantité)
function miseSuivantPreset(f) {
  const x = f || {}; return { ...(Array.isArray(x.equipementIds) && x.equipementIds.length ? { equipementIds: [...x.equipementIds] } : {}), ...(x.champs && typeof x.champs === 'object' ? { champs: { ...x.champs } } : {}), date: x.date, heure: x.heure || '', chantierId: x.chantierId || '', finiPlaceId: x.finiPlaceId || '', ddm: x.ddm || '', bouchage: { ...(x.bouchage || {}) }, filtration: x.filtration || '', gaz: [...(x.gaz || [])], operateurs: [...(x.operateurs || [])],
    formats: (x.formats || []).filter((y) => y && y.format).map((y) => ({ format: y.format, nb: '' })), sources: [{ portionId: '', volL: '' }], casse: '', designation: '', controles: [], lignes: [],
    fournitures: (x.fournitures || []).filter((y) => y && y.produitId).map((y) => ({ ...y, qty: '', calc: undefined, manuel: false })), ...((x.consommables || []).length ? { consommables: x.consommables.filter((y) => y && y.produitId).map((y) => ({ ...y, qty: '' })) } : {}), isobaro: { ...(x.isobaro || { actif: false }), ...(x.isobaro && x.isobaro.actif ? {} : { pression: '', temperature: '', dosageGL: '' }) } };
}
