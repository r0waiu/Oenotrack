/* ============ MISE EN PAGE DES IMPRESSIONS DES PLANS (0.101.0-alpha.1) ============
   Demande de l'exploitation du 11/12/2026 (lot 7 de l'audit des opérations) : personnaliser l'impression du plan de vinification, du plan
   de nettoyage et du plan de maintenance — format, nombre de feuilles, couleurs — en restant ergonomique.
   Décisions : A4 portrait et paysage, A3, affiche en plusieurs A4 (2, 4, 6 ou 9 feuilles, recouvrement de 10 mm, traits de coupe, repère
   « ligne 1 · colonne 2 ») ; « tenir sur n feuilles » par défaut, taille du texte réglable à la main ; jeux de couleurs prêts (charte, noir
   et blanc, contrasté) et couleur d'accent libre ; un réglage par type de plan, dans la base (mêmes impressions pour toute l'équipe) ;
   qui peut modifier le plan enregistre pour l'équipe, les autres ajustent pour une impression sans enregistrer.
   Données : db.impressionsPlans = [{ id: vinif | nettoyage | maintenance, format, orientation, affiche, ajustement, feuilles, taille, jeu,
   accent, par, le }] — un élément par type de plan ; sans élément : A4, sens de la forme, taille normale, couleurs de la charte.
   Ce fichier ne mesure rien : la page mesure (61da-mise-en-page.jsx) et lui donne ses mesures. */
const IMP_PLANS = [
  { id: 'vinif', label: 'Plans de vinification', modules: ['plan'] },
  { id: 'nettoyage', label: 'Plan de nettoyage', modules: ['hygiene'] },
  { id: 'maintenance', label: 'Plan de maintenance', modules: ['hygiene', 'equipements'] },
  // 0.183.0-alpha.1 : trois types d'impression de plus ; origine = sans réglage, l'impression reste exactement celle d'avant
  { id: 'schemas', label: 'Schémas d’un lot', modules: ['plan', 'ops'], origine: true },
  { id: 'listes', label: 'Listes imprimées', modules: ['params'], origine: true },
  { id: 'rapport', label: 'Rapport de traçabilité', modules: ['trace'], origine: true },
];
const IMP_FORMATS = [{ id: 'a4', label: 'A4', mm: [210, 297] }, { id: 'a3', label: 'A3', mm: [297, 420] }, { id: 'affiche', label: 'Affiche en plusieurs A4', mm: [210, 297] }];
const IMP_ORIENTATIONS = [{ id: 'auto', label: 'Selon la forme' }, { id: 'portrait', label: 'Portrait' }, { id: 'paysage', label: 'Paysage' }];
const IMP_AFFICHE_FEUILLES = [2, 4, 6, 9];
const IMP_AJUSTEMENTS = ['feuilles', 'taille'];
const IMP_JEUX = [{ id: 'charte', label: 'Couleurs de la charte' }, { id: 'nb', label: 'Noir et blanc' }, { id: 'contraste', label: 'Contrasté' }];
const IMP_MARGE_MM = 10; // marge de chaque feuille
const IMP_RECOUVREMENT_MM = 10; // affiche : bande commune à deux feuilles voisines
const IMP_BANDE_MM = 5; // affiche : bande réservée aux traits de coupe et au repère de la feuille
const IMP_TAILLE_MIN = 40; // taille du texte réglée à la main, en %
const IMP_TAILLE_MAX = 250;
const IMP_FEUILLES_MAX = 40;
const IMP_Z_MIN = 0.35; // plus petit texte accepté pour « tenir sur n feuilles » (35 % de la taille normale)
const IMP_Z_MAX = 2; // plus grand texte quand on donne plus de feuilles qu'il n'en faut
const IMP_Z_AFFICHE_MAX = 6; // une affiche se lit de loin
const IMP_Z_PETIT = 0.7; // en dessous : texte signalé « petit »
const IMP_PX_MM = 96 / 25.4; // pixels CSS par millimètre
// 0.183.0-alpha.1 : marges réglables, en-tête et pied répétés, affiche en feuilles A3 — gardés seulement quand ils servent
const IMP_MARGE_MIN = 5; const IMP_MARGE_MAX = 25;
const IMP_MARGE_ENTETE = 12; // en-tête et pied répétés : place gardée en haut et en bas
const IMP_PLUS = ['marge', 'entete', 'affichePapier'];
const IMP_AFFICHE_PAPIERS = [{ id: 'a4', label: 'Feuilles A4' }, { id: 'a3', label: 'Feuilles A3' }];
const IMP_CLES = ['format', 'orientation', 'affiche', 'ajustement', 'feuilles', 'taille', 'jeu', 'accent', ...IMP_PLUS];

const impDefaut = () => ({ format: 'a4', orientation: 'auto', affiche: 4, ajustement: 'feuilles', feuilles: null, taille: 100, jeu: 'charte', accent: '' });
// 0.197.0-alpha.1 : « listes:<nom> » = mise en page propre à une liste (16cz), mêmes droits que « listes »
const impPlanDef = (plan) => IMP_PLANS.find((p) => p.id === plan) || (IMP_LISTE_RE.test(String(plan || '')) ? { ...IMP_PLANS.find((p) => p.id === 'listes'), id: plan } : null);
// couleur écrite « #rrggbb » (ou « #rgb ») → « #rrggbb » en minuscules, sinon ''
const impHex = (s) => {
  const t = String(s == null ? '' : s).trim().toLowerCase(); let m = /^#?([0-9a-f]{6})$/.exec(t); if (m) return `#${m[1]}`;
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t); return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}` : '';
};
// réglage lisible : toute valeur inconnue (version plus récente, saisie abîmée) revient à la valeur par défaut — l'élément gardé n'est pas modifié
function impReglageNorm(x) {
  const d = impDefaut(); const o = x && typeof x === 'object' ? x : {};
  const dans = (v, L, def) => (L.includes(v) ? v : def);
  const n = (v) => { const k = typeof v === 'number' ? v : hasNum(v) ? num(v) : NaN; return Number.isFinite(k) ? k : null; };
  const f = n(o.feuilles); const t = n(o.taille); const mg = n(o.marge); const marge = mg != null ? clamp(Math.round(mg), IMP_MARGE_MIN, IMP_MARGE_MAX) : IMP_MARGE_MM;
  return {
    format: dans(o.format, IMP_FORMATS.map((y) => y.id), d.format), orientation: dans(o.orientation, IMP_ORIENTATIONS.map((y) => y.id), d.orientation),
    affiche: dans(n(o.affiche), IMP_AFFICHE_FEUILLES, d.affiche), ajustement: dans(o.ajustement, IMP_AJUSTEMENTS, d.ajustement),
    feuilles: f != null && f >= 1 ? Math.min(IMP_FEUILLES_MAX, Math.round(f)) : null,
    taille: t != null ? Math.round(clamp(t, IMP_TAILLE_MIN, IMP_TAILLE_MAX)) : d.taille,
    jeu: dans(o.jeu, IMP_JEUX.map((y) => y.id), d.jeu), accent: impHex(o.accent),
    ...(marge !== IMP_MARGE_MM ? { marge } : {}), ...(o.entete === true ? { entete: true } : {}), ...(o.affichePapier === 'a3' ? { affichePapier: 'a3' } : {}), // 0.183.0-alpha.1
  };
}
const impEnregistre = (db, plan) => (Array.isArray(db && db.impressionsPlans) ? db.impressionsPlans : []).find((x) => x && x.id === plan) || null;
// réglage d'un type de plan : celui de l'équipe, sinon les valeurs par défaut
const impReglage = (db, plan) => ({ ...impReglageNorm(impEnregistre(db, plan)), enregistre: !!impEnregistre(db, plan) });
const impEgal = (a, b) => { const x = impReglageNorm(a); const y = impReglageNorm(b); return IMP_CLES.every((k) => x[k] === y[k]); };
// contrôle d'une saisie : { msg, champ } ou null
function impReglageControle(s) {
  const o = s && typeof s === 'object' ? s : {};
  if (o.format != null && !IMP_FORMATS.some((y) => y.id === o.format)) return { msg: 'Format de papier inconnu.', champ: 'format' };
  if (o.orientation != null && !IMP_ORIENTATIONS.some((y) => y.id === o.orientation)) return { msg: 'Sens du papier inconnu.', champ: 'orientation' };
  if (o.affiche != null && !IMP_AFFICHE_FEUILLES.includes(Number(o.affiche))) return { msg: 'Une affiche se compose de 2, 4, 6 ou 9 feuilles A4.', champ: 'affiche' };
  if (o.ajustement != null && !IMP_AJUSTEMENTS.includes(o.ajustement)) return { msg: 'Ajustement inconnu.', champ: 'ajustement' };
  if (o.feuilles != null && o.feuilles !== '') { const f = hasNum(o.feuilles) ? num(o.feuilles) : NaN; if (!Number.isInteger(f) || f < 1 || f > IMP_FEUILLES_MAX) return { msg: `Nombre de feuilles : un entier de 1 à ${IMP_FEUILLES_MAX}.`, champ: 'feuilles' }; }
  if (o.taille != null && o.taille !== '') { const t = hasNum(o.taille) ? num(o.taille) : NaN; if (!Number.isFinite(t) || t < IMP_TAILLE_MIN || t > IMP_TAILLE_MAX) return { msg: `Taille du texte : de ${IMP_TAILLE_MIN} à ${IMP_TAILLE_MAX} %.`, champ: 'taille' }; }
  if (o.jeu != null && !IMP_JEUX.some((y) => y.id === o.jeu)) return { msg: 'Jeu de couleurs inconnu.', champ: 'jeu' };
  if (o.accent != null && o.accent !== '' && !impHex(o.accent)) return { msg: 'Couleur d’accent : choisissez une couleur (forme #rrggbb).', champ: 'accent' };
  if (o.marge != null && o.marge !== '') { const m = hasNum(o.marge) ? num(o.marge) : NaN; if (!Number.isFinite(m) || m < IMP_MARGE_MIN || m > IMP_MARGE_MAX) return { msg: `Marges : de ${IMP_MARGE_MIN} à ${IMP_MARGE_MAX} mm.`, champ: 'marge' }; }
  if (o.affichePapier != null && !IMP_AFFICHE_PAPIERS.some((y) => y.id === o.affichePapier)) return { msg: 'Une affiche s’imprime sur des feuilles A4 ou A3.', champ: 'affichePapier' };
  return null;
}
// marge réelle d'une feuille, en mm : au moins 12 mm quand l'en-tête et le pied sont répétés
const impMarge = (reglage) => { const r = impReglageNorm(reglage); const m = r.marge != null ? r.marge : IMP_MARGE_MM; return r.entete ? Math.max(m, IMP_MARGE_ENTETE) : m; };
// un type d'impression sans réglage garde son impression d'origine (schémas, listes, rapport de traçabilité)
const impOrigine = (plan) => !!(impPlanDef(plan) || {}).origine;
// qui peut enregistrer le réglage pour l'équipe : l'écriture sur le module du plan
const impPeutEnregistrer = (db, uid, plan) => { const p = impPlanDef(plan); return !!p && p.modules.some((m) => niveauModule(db, uid, m) === 'ecriture'); };
// enregistre le réglage d'un type de plan (les champs inconnus de l'élément sont gardés)
function impReglageSet(db, plan, s, uid) {
  if (!impPlanDef(plan)) return fail('Type de plan inconnu.');
  const e = impReglageControle(s); if (e) return fail(e.msg, { champ: e.champ });
  const v = impReglageNorm({ ...(impEnregistre(db, plan) || {}), ...(s || {}) });
  if (s && (s.feuilles === '' || s.feuilles === null)) v.feuilles = null;
  if (!Array.isArray(db.impressionsPlans)) db.impressionsPlans = [];
  const i = db.impressionsPlans.findIndex((x) => x && x.id === plan); const av = i >= 0 ? db.impressionsPlans[i] : null;
  const ap = { ...(av || {}), id: plan, ...v, par: uid || (av && av.par) || '', le: new Date().toISOString() }; IMP_PLUS.forEach((k) => { if (v[k] == null) delete ap[k]; });
  if (i >= 0) db.impressionsPlans[i] = ap; else db.impressionsPlans.push(ap);
  return okr({ reglage: ap });
}
// retire le réglage de l'équipe : l'impression revient à sa mise en page d'origine
function impReglageRetirer(db, plan) {
  const i = (Array.isArray(db.impressionsPlans) ? db.impressionsPlans : []).findIndex((x) => x && x.id === plan); if (i < 0) return fail('Aucune mise en page enregistrée.');
  db.impressionsPlans.splice(i, 1); return okr({});
}

/* ---------- papier ---------- */
// feuille d'un format simple : { format: 'A4' | 'A3', orientation, page [l, h] en mm, utile [l, h] en mm }
function impPapier(reglage, orientationForme) {
  const r = impReglageNorm(reglage); const f = IMP_FORMATS.find((y) => y.id === (r.format === 'affiche' ? 'a4' : r.format));
  const o = r.orientation === 'auto' ? (orientationForme === 'paysage' ? 'paysage' : 'portrait') : r.orientation;
  const page = o === 'paysage' ? [f.mm[1], f.mm[0]] : [f.mm[0], f.mm[1]];
  return { format: f.label, orientation: o, page, utile: [page[0] - 2 * impMarge(r), page[1] - 2 * impMarge(r)], ...(impMarge(r) !== IMP_MARGE_MM ? { marge: impMarge(r) } : {}) };
}
// affiche de n feuilles A4 : les dispositions possibles — { n, cols, rows, feuille (sens de chaque feuille), fen [l, h] (partie imprimée
// d'une feuille, en mm), pas [x, y] (décalage d'une feuille à la suivante), poster [l, h] (affiche assemblée) }
// papier = 'a3' : feuilles A3 (0.183.0-alpha.1), la grille porte alors papier: 'a3'
function impAfficheGrilles(n, orientation, papier) {
  const G = { 2: [[2, 1], [1, 2]], 4: [[2, 2]], 6: [[3, 2], [2, 3]], 9: [[3, 3]] }[n] || [[2, 2]]; const out = [];
  const retrait = 2 * IMP_MARGE_MM + 2 * IMP_BANDE_MM; const a3 = papier === 'a3'; const [pl, ph] = a3 ? [297, 420] : [210, 297];
  G.forEach(([cols, rows]) => ['portrait', 'paysage'].forEach((feuille) => {
    const fen = feuille === 'portrait' ? [pl - retrait, ph - retrait] : [ph - retrait, pl - retrait];
    const pas = [fen[0] - IMP_RECOUVREMENT_MM, fen[1] - IMP_RECOUVREMENT_MM];
    const poster = [fen[0] + (cols - 1) * pas[0], fen[1] + (rows - 1) * pas[1]];
    if (orientation === 'portrait' && poster[0] > poster[1]) return;
    if (orientation === 'paysage' && poster[0] < poster[1]) return;
    out.push({ n: cols * rows, cols, rows, feuille, fen, pas, poster, ...(a3 ? { papier: 'a3' } : {}) });
  }));
  return out;
}
// feuilles d'une affiche, de gauche à droite puis de haut en bas : { rang, ligne, colonne, x, y } (coin haut gauche de la partie imprimée, en mm)
const impAfficheTuiles = (g) => { const T = []; for (let r = 0; r < g.rows; r += 1) for (let c = 0; c < g.cols; c += 1) T.push({ rang: T.length + 1, ligne: r + 1, colonne: c + 1, x: c * g.pas[0], y: r * g.pas[1] }); return T; };
const impAfficheRepere = (t, g, titre) => `${titre || 'Affiche'} — feuille ${t.rang} sur ${g.n} (ligne ${t.ligne}, colonne ${t.colonne})`;

/* ---------- ajustement ---------- */
// plus grande taille z de [min, max] pour laquelle tient(z) est vrai (tient est décroissant : plus le texte est grand, moins il tient)
function impAjuster(tient, min, max, pas) {
  if (tient(max)) return { z: max, tient: true };
  if (!tient(min)) return { z: min, tient: false };
  let a = min; let b = max;
  for (let i = 0; i < (pas || 9); i += 1) { const m = (a + b) / 2; if (tient(m)) a = m; else b = m; }
  return { z: Math.floor(a * 100) / 100, tient: true };
}
// taille demandée d'après le réglage : null = à chercher (tenir sur n feuilles, affiche au plus grand)
function impTailleDemandee(reglage) {
  const r = impReglageNorm(reglage);
  if (r.ajustement === 'taille') return r.taille / 100;
  if (r.format === 'affiche') return null;
  return r.feuilles == null ? 1 : null;
}
// phrase du résultat : « 3 feuilles A4 paysage · texte à 86 % »
function impResumeTexte(c) {
  if (!c) return '';
  const pct = Math.round((c.echelle || 1) * 100);
  if (c.grille && c.grille.papier === 'a3') return `Affiche de ${c.grille.n} feuilles A3 (${c.grille.cols} × ${c.grille.rows}) · ${Math.round(c.grille.poster[0] / 10)} × ${Math.round(c.grille.poster[1] / 10)} cm · texte à ${pct} %`;
  if (c.grille) return `Affiche de ${c.grille.n} feuilles A4 (${c.grille.cols} × ${c.grille.rows}) · ${Math.round(c.grille.poster[0] / 10)} × ${Math.round(c.grille.poster[1] / 10)} cm · texte à ${pct} %`;
  return c.orientation === 'paysage' ? `${c.pages} feuille(s) ${c.format} en paysage · texte à ${pct} %` : `${c.pages} feuille(s) ${c.format} en portrait · texte à ${pct} %`;
}
// alertes du résultat (jamais un refus)
function impAlertes(reglage, c, liste) {
  if (!c) return []; const r = impReglageNorm(reglage); const A = [];
  if (c.tient === false && r.format !== 'affiche' && r.ajustement === 'feuilles' && r.feuilles != null) A.push({ id: 'trop', msg: liste ? `La liste ne tient pas sur ${r.feuilles} feuille(s), même avec le plus petit texte : ${c.pages} feuille(s) seront imprimées.` : `Le plan ne tient pas sur ${r.feuilles} feuille(s), même avec le plus petit texte : ${c.pages} feuille(s) seront imprimées.` });
  if ((c.echelle || 1) < IMP_Z_PETIT) A.push({ id: 'petit', msg: 'Texte petit : donnez plus de feuilles, passez en A3 ou choisissez une affiche.' });
  return A;
}

/* ---------- couleurs ---------- */
const impRvb = (hex) => { const h = impHex(hex) || '#000000'; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const impVersHex = (rvb) => `#${rvb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`;
const impLuminance = (hex) => { const [r, g, b] = impRvb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const impContraste = (a, b) => { const x = impLuminance(a); const y = impLuminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const impMele = (hex, vers, k) => { const a = impRvb(hex); const b = impRvb(vers); return impVersHex(a.map((v, i) => v * k + b[i] * (1 - k))); };
// couleurs tirées de la couleur d'accent : fond plein et son encre, texte lisible sur le blanc, fond doux, filet
function impAccentVars(hex) {
  const accent = impHex(hex); if (!accent) return null;
  let texte = accent; for (let i = 0; i < 20 && impContraste(texte, '#ffffff') < 4.5; i += 1) texte = impMele(texte, '#000000', 0.88);
  return { accent, encre: impContraste(accent, '#ffffff') >= impContraste(accent, '#000000') ? '#ffffff' : '#000000', texte, doux: impMele(accent, '#ffffff', 0.08), ligne: impMele(accent, '#ffffff', 0.4) };
}
// classes posées sur le rapport : jeu de couleurs, couleur d'accent (jamais en noir et blanc)
function impClasses(reglage) {
  const r = impReglageNorm(reglage); const C = [];
  if (r.jeu === 'nb') C.push('imp-nb'); if (r.jeu === 'contraste') C.push('imp-contraste');
  if (r.accent && r.jeu !== 'nb') C.push('imp-accent');
  return C;
}
// variables CSS de la couleur d'accent (objet de style), ou {} sans accent
function impStyleVars(reglage) {
  const r = impReglageNorm(reglage); const v = r.jeu !== 'nb' ? impAccentVars(r.accent) : null; if (!v) return {};
  return { '--imp-accent': v.accent, '--imp-accent-encre': v.encre, '--imp-accent-texte': v.texte, '--imp-accent-doux': v.doux, '--imp-accent-ligne': v.ligne };
}
// droits : chaque élément changé demande l'écriture sur le module de son plan — identifiant du plan refusé, ou ''
function impGardeRefus(avant, apres, ecr) {
  const A = Array.isArray(avant) ? avant : []; const B = Array.isArray(apres) ? apres : []; const ids = uniq([...A, ...B].filter(Boolean).map((x) => x.id));
  for (const id of ids) {
    const a = A.find((x) => x && x.id === id); const b = B.find((x) => x && x.id === id); if (JSON.stringify(a || null) === JSON.stringify(b || null)) continue;
    const p = impPlanDef(id); if (!(p ? p.modules.some(ecr) : ecr('params'))) return id;
  }
  return '';
}

/* ---------- en-tête et pied répétés, feuille de l'impression directe (0.183.0-alpha.1) ---------- */
// textes répétés sur chaque feuille : { haut: [gauche, droite], bas } ; le n° de page est ajouté par le PDF ou par le navigateur
const impEnteteTextes = (titre, exploitation, date) => ({ haut: [String(titre || ''), String(exploitation || '')], bas: `Œnotrack · édité le ${date}` });
const impPageTexte = (i, n) => `page ${i} sur ${n}`;
const impCssTexte = (s) => `"${String(s == null ? '' : s).replace(/[\n\r\f]+/g, ' ').replace(/["\\<>]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}"`;
// règle @page de l'impression directe quand les réglages sortent des pages fixes de la feuille de style (marges, en-tête, affiche A3) ; '' sinon.
// Les boîtes de marge (@top-left…) sont comprises par Chrome et Edge récents ; ailleurs elles sont ignorées, le PDF les écrit toujours.
function impFeuilleCss(reglage, c, textes, mots) {
  if (!c) return ''; const r = impReglageNorm(reglage); const a3 = !!(c.grille && c.grille.papier === 'a3'); const m = impMarge(r);
  if (c.grille ? !a3 : m === IMP_MARGE_MM && !r.entete) return '';
  const police = 'font:7.5pt Arial,Helvetica,sans-serif;color:#555'; const T = !c.grille && r.entete && textes ? textes : null; const [avant, entre] = mots || ['page', 'sur'];
  const boites = T ? `@top-left{content:${impCssTexte(T.haut[0])};${police}}@top-right{content:${impCssTexte(T.haut[1])};${police}}@bottom-left{content:${impCssTexte(T.bas)};${police}}@bottom-right{content:${impCssTexte(`${avant} `)} counter(page) ${impCssTexte(` ${entre} `)} counter(pages);${police}}` : '';
  return `@page implibre{size:${c.grille ? 'A3' : c.format} ${c.orientation === 'paysage' ? 'landscape' : 'portrait'};margin:${c.grille ? IMP_MARGE_MM : m}mm;${boites}}`;
}
