/* ============ DÉGUSTATION : FICHES TYPES PERSONNALISABLES ET DEUX NIVEAUX (0.122.0-alpha.1) ============
   Demande de l'exploitation : deux fiches au choix du dégustateur — simplifiée (vignerons) et expert (jury de dégustateurs confirmés) —, et une
   personnalisation complète des fiches, en restant simple d'utilisation.
   - Une fiche type = rubriques et critères (échelles à crans avec leurs noms et leurs couleurs, nombre, oui / non, choix dans une liste,
     texte), barème, descripteurs et altérations, aides, critères obligatoires, présentation de la fiche imprimée. Chaque rubrique et
     chaque critère est marqué « simplifiée et expert » ou « expert seulement » : une seule définition, des résultats qui se comparent.
   - Les quatre fiches d'origine (rapide, complète, effervescent, moût) restent dans le code, se copient pour être personnalisées.
   - Données : db.fichesDegustation = [{ id, nom, description, base, effervescent, bareme { total, parties [{ id, label, max }] },
     niveauDefaut, rubriques [{ id, label, icone, aide, expert, criteres [critère] }], aromes | null, defauts | null,
     intensiteDescripteurs, presentation { titre, entete, pied, couleur }, par, le, maj }] ;
     critère = { id, ref?, label, type (echelle | nombre | ouinon | choix | texte | texteLong | aromes | defauts | note | commentaire |
     decision), expert, obligatoire, aide, si?, niveaux? [{ label, couleur }], parFamille? { blanc|rose|rouge: niveaux }, couleurs?,
     min?, max?, unite?, decimales?, options?, multiple? }.
   - Séance : d.ficheTypeId + d.ficheType (copie de la fiche type gardée à la création, rafraîchie tant qu'aucune fiche n'est saisie),
     d.fiche = fiche d'origine de base (lue par les versions antérieures), d.niveauDefaut (fiche proposée aux dégustateurs).
   - Fiche d'un dégustateur : evaluations[].niveau (simple | expert), .valeursPlus (critères de l'exploitation et critères ajoutés en
     0.122 : une version antérieure qui réenregistre la fiche les garde, ils ne sont pas dans « valeurs »), .aromesIntensite
     ({ 'famille:descripteur': 1 | 2 | 3 }, fiche expert). */
const FT_NIVEAUX = [['simple', 'Fiche simplifiée'], ['expert', 'Fiche expert']];
const FT_NIVEAUX_AIDE = { simple: 'Quelques critères, une note et un avis, un vin à la fois : pour les vignerons.', expert: 'Tous les critères, les descripteurs et la note par partie : pour un jury de dégustateurs confirmés.' };
const FT_TYPES = [['echelle', 'Échelle à crans'], ['nombre', 'Nombre'], ['ouinon', 'Oui / non'], ['choix', 'Choix dans une liste'], ['texte', 'Texte court'], ['texteLong', 'Texte long']];
const FT_SPECIAUX = [['aromes', 'Arômes perçus'], ['defauts', 'Altérations perçues'], ['note', 'Note'], ['commentaire', 'Commentaires'], ['decision', 'Avis']];
const FT_SI = [['', 'Toujours'], ['effervescent', 'Vins effervescents seulement'], ['rouge_rose', 'Rouges et rosés seulement']];
const FT_ICONES = ['👁', '🌿', '🥂', '⚠', '★', '🍇', '🍷', '🫗', '🍾', '🔬', '🌡', '◉'];
const FT_MAX = { fiches: 60, rubriques: 12, criteres: 60, niveaux: 10, options: 20, familles: 40, descripteurs: 80, nom: 80, label: 80, aide: 300, description: 300, entete: 600, total: 1000, parties: 8 };
const FT_COULEUR_RE = /^#[0-9a-fA-F]{6}$/;
const FT_ECHANGE_FORMAT = 'oenotrack-fiches-degustation'; const FT_ECHANGE_VERSION = 1; const FT_ECHANGE_MAX_OCTETS = 2000000;
const FT_NIVEAU_CLE = 'oenotrack-degustation-niveau'; // choix du dégustateur gardé sur l'appareil (interface)
// critères de chaque fiche d'origine gardés dans la fiche simplifiée (les autres : expert seulement)
const FT_SIMPLES = {
  complete: ['teinte', 'couleur', 'intensiteCouleur', 'intensiteNez', 'equilibre', 'persistance', 'defauts', 'note', 'commentaire', 'decision'],
  effervescent: ['teinte', 'couleur', 'intensiteCouleur', 'effervescence', 'bulle', 'intensiteNez', 'equilibre', 'persistance', 'defauts', 'note', 'commentaire', 'decision'],
  rapide: ['intensiteNez', 'defauts', 'note', 'commentaire', 'decision'],
  mout: ['intensiteCouleur', 'intensiteNez', 'sucreMout', 'aciditeMout', 'defauts', 'note', 'commentaire', 'decision'],
};
const ftNiveau = (x) => (x === 'simple' ? 'simple' : 'expert');
const ftEstType = (id) => /^ft/.test(String(id || '')) && !DG_FICHES[id];
const fichesDegustation = (db) => ((db && db.fichesDegustation) || []).filter((f) => f && f.id);
const ftDe = (db, id) => fichesDegustation(db).find((f) => f.id === id) || null;
const ftCouleur = (x) => (FT_COULEUR_RE.test(String(x || '')) ? String(x).toUpperCase() : '');
const ftTxt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
// type d'un critère d'origine d'après son modèle
const ftTypeOrigine = (c) => (c.type === 'texte' ? 'texte' : c.type === 'texteLong' ? 'commentaire' : ['aromes', 'defauts', 'note', 'decision'].includes(c.type) ? c.type : 'echelle');
/* ---------- fiche d'origine vue comme une fiche type (jamais gardée) ---------- */
function ftOrigine(db, ficheId, baremeId) {
  const id = DG_FICHES[ficheId] ? ficheId : 'complete'; const F = DG_FICHES[id]; const g = degReglage(db); const simples = FT_SIMPLES[id] || FT_SIMPLES.complete;
  const extra = id === 'mout' ? [{ rub: 'bouche', c: { id: 'sucreMout', label: 'Sucre', echelle: 'sucre_mout' } }, { rub: 'bouche', c: { id: 'aciditeMout', label: 'Acidité', echelle: 'acidite_mout' } }] : [];
  const garde = (c) => !F.criteres || F.criteres.includes(c.id) || (c.id === 'teinte' && F.criteres.includes('couleur'));
  const B = DG_BAREMES[baremeId] || DG_BAREMES[F.bareme === 'sur20' ? g.bareme : F.bareme] || DG_BAREMES.sur20;
  return { id, nom: F.label, origine: true, base: id, effervescent: !!F.effervescent, bareme: { total: B.total, parties: B.parties.map(([k, label, max]) => ({ id: k, label, max })) }, niveauDefaut: 'expert',
    rubriques: DG_RUBRIQUES.map((r) => ({ id: r.id, label: r.label, icone: r.icone, aide: '', expert: false, criteres: [...r.criteres, ...extra.filter((x) => x.rub === r.id).map((x) => x.c)].filter(garde).map((c) => ({ id: c.id, ref: c.id, label: c.label, type: ftTypeOrigine(c), expert: !simples.includes(c.id), obligatoire: false, aide: c.aide || '', ...(c.si ? { si: c.si } : {}), ...(c.ancien ? { ancien: true } : {}), ...(c.plus ? { plus: true } : {}), ...(c.expertSeul ? { expert: true } : {}) })) })).filter((r) => r.criteres.length),
    aromes: null, defauts: null, intensiteDescripteurs: true, presentation: { titre: '', entete: '', pied: '', couleur: '' } };
}
// définition d'une fiche : identifiant d'origine ou d'une fiche type, séance (sa copie, sinon sa fiche d'origine), ou définition déjà faite
function ftDef(db, x) {
  if (x && typeof x === 'object' && Array.isArray(x.rubriques)) return ftAvecConditions(x);
  if (x && typeof x === 'object' && Array.isArray(x.echantillons)) return x.ficheType && Array.isArray(x.ficheType.rubriques) ? ftAvecConditions(x.ficheType) : ftOrigine(db, x.fiche, x.bareme);
  if (ftEstType(x)) { const f = ftDe(db, x); if (f) return ftAvecConditions(f); }
  return ftOrigine(db, x);
}
/* 0.123.0-alpha.1 : conditions des critères aussi gardées au niveau de la fiche (f.conditions = { id du critère: condition }) — une version
   antérieure qui réenregistre la fiche réécrit ses critères sans « cond » mais garde cette clé ; elles sont relues ici (copie, jamais l'original) */
function ftAvecConditions(f) {
  const K = f && f.conditions && typeof f.conditions === 'object' ? f.conditions : null; if (!K) return f;
  const manque = (f.rubriques || []).some((r) => (r.criteres || []).some((c) => c && !c.cond && K[c.id])); if (!manque) return f;
  const g = JSON.parse(JSON.stringify(f)); g.rubriques.forEach((r) => (r.criteres || []).forEach((c) => { if (c && !c.cond && K[c.id]) c.cond = K[c.id]; })); return g;
}
const ftBareme = (def) => { const b = (def && def.bareme) || {}; const P = (b.parties || []).map((p) => [p.id, p.label, num(p.max)]); const total = num(b.total) || 20; return { label: P.length ? `Sur ${fmt(total)} (${P.map((p) => p[1]).join(', ')})` : `Note unique sur ${fmt(total)}`, total, parties: P }; };
// barème d'origine le plus proche (gardé dans la séance pour les versions antérieures)
const ftBaremeProche = (def) => { const B = ftBareme(def); if (B.parties.length) return B.total >= 100 ? 'sur100' : 'sur20'; return B.total === 10 ? 'simple10' : B.total === 9 ? 'hedonique9' : 'simple20'; };
// niveaux d'une échelle (libellés et couleurs) pour un échantillon ; null : critère sans échelle
function ftNiveaux(c, coul) {
  if (c.type !== 'echelle') return null; const C = ['blanc', 'rose', 'rouge'].includes(coul) ? coul : 'blanc';
  if (c.parFamille && Array.isArray(c.parFamille[C]) && c.parFamille[C].length) return c.parFamille[C];
  if (Array.isArray(c.niveaux) && c.niveaux.length) return c.niveaux;
  const m = c.ref ? degCritere(c.ref) : null; if (!m) return null; const ech = m.echelleParCouleur ? m.echelleParCouleur[C] : m.echelle; const L = DG_ECHELLES[ech] || [];
  const T = typeof DG_TEINTES !== 'undefined' ? DG_TEINTES[ech] : null; return L.map((label, i) => ({ label, couleur: T && T.length === L.length ? T[i] : '' }));
}
/* critères d'une fiche pour un échantillon et un niveau : rubriques → critères affichés (forme lue par l'interface et les résultats) ;
   c.cle = où la valeur est gardée (« valeurs » : critères d'origine d'avant 0.122 ; « valeursPlus » : critères de l'exploitation, ajouts de 0.122) */
function ftCriteres(db, fiche, ech, opts) {
  const o = opts || {}; const def = ftDef(db, fiche); const g = degReglage(db); const e = ech || {}; const coul = ['blanc', 'rose', 'rouge'].includes(e.couleur) ? e.couleur : 'blanc'; const eff = !!e.effervescent || !!def.effervescent;
  const niv = o.niveau === 'simple' ? 'simple' : 'expert'; const anciens = !!o.anciens;
  const off = (c) => def.origine && c.ref && (g.criteresOff.includes(c.ref) || (c.ref === 'teinte' && g.criteresOff.includes('couleur')));
  const garde = (c) => { if (c.ancien && !anciens) return false; if (off(c)) return false; if (c.si === 'effervescent' && !eff) return false; if (c.si === 'rouge_rose' && coul === 'blanc') return false; if (niv === 'simple' && c.expert && !o.tous) return false; return true; };
  const teinteDef = def.rubriques.flatMap((r) => r.criteres).find((c) => c.ref === 'teinte' || c.id === 'teinte');
  return def.rubriques.filter((r) => !(niv === 'simple' && r.expert && !o.tous)).map((r) => ({ id: r.id, label: r.label, icone: r.icone || '◉', aide: r.aide || '', expert: !!r.expert,
    criteres: r.criteres.filter(garde).map((c) => {
      const N = ftNiveaux(c, coul); const m = c.ref ? degCritere(c.ref) : null;
      const base = { id: c.id, ref: c.ref || '', label: c.label, aide: c.aide || '', obligatoire: !!c.obligatoire, expert: !!c.expert, ftType: c.type, cle: c.ref && !c.plus && !(m && m.plus) ? 'valeurs' : 'valeursPlus', ...(ftCondNorm(c.cond) ? { cond: ftCondNorm(c.cond) } : {}) }; // 0.126.0-alpha.1 : forme lue (étape)
      if (c.type === 'echelle') { const out = { ...base, echelle: m ? (m.echelleParCouleur ? m.echelleParCouleur[coul] : m.echelle) : '', niveaux: (N || []).map((x) => x.label) };
        const cols = (N || []).map((x) => ftCouleur(x.couleur)); if (cols.length && cols.every(Boolean) && (c.couleurs || c.parFamille || (c.ref === 'teinte'))) out.couleursNiveaux = cols;
        if (c.ref === 'intensiteCouleur' && teinteDef) { const T = ftNiveaux(teinteDef, coul); if (T && T.every((x) => ftCouleur(x.couleur))) out.teintesBase = T.map((x) => x.couleur); }
        return out; }
      if (c.type === 'commentaire') return { ...base, type: 'texteLong', id: 'commentaire' };
      if (['aromes', 'defauts', 'note', 'decision'].includes(c.type)) return { ...base, type: c.type };
      if (c.type === 'texte' || c.type === 'texteLong') return { ...base, type: c.type, ...(c.ref ? { cle: 'valeurs' } : {}) };
      if (c.type === 'nombre') return { ...base, type: 'nombre', min: hasNum(c.min) ? num(c.min) : null, max: hasNum(c.max) ? num(c.max) : null, unite: c.unite || '', decimales: Number.isInteger(c.decimales) ? c.decimales : 1 };
      if (c.type === 'ouinon') return { ...base, type: 'ouinon' };
      if (c.type === 'choix') return { ...base, type: 'choix', options: (c.options || []).slice(), multiple: !!c.multiple };
      return null; }).filter(Boolean) })).filter((r) => r.criteres.length);
}
// valeur d'une fiche pour un critère (selon l'endroit où elle est gardée)
const dgValeur = (v, c) => (v ? ((v[(c && c.cle) || 'valeurs'] || {})[c && c.id]) : undefined);
// descripteurs d'une fiche (ceux de la fiche type, sinon les réglages communs)
const ftAromes = (db, def) => (def && Array.isArray(def.aromes) ? def.aromes.filter((f) => !f.masque).map((f) => ({ id: f.id, label: f.label, descripteurs: (f.descripteurs || []).slice() })) : degAromes(db));
const ftDefauts = (db, def) => (def && Array.isArray(def.defauts) ? def.defauts.filter((f) => !f.masque).map((f) => ({ id: f.id, label: f.label, descripteurs: (f.descripteurs || []).slice(), cause: f.cause || '' })) : degDefauts(db));
/* ---------- contrôle et enregistrement d'une fiche type ---------- */
function ftNiveauxNorm(L, chemin) {
  if (!Array.isArray(L)) return { msg: 'Indiquez les niveaux de l’échelle.', champ: chemin };
  if (L.length < 2) return { msg: 'Une échelle a au moins deux niveaux.', champ: chemin }; if (L.length > FT_MAX.niveaux) return { msg: `Au plus ${FT_MAX.niveaux} niveaux par échelle.`, champ: chemin };
  const out = []; for (let k = 0; k < L.length; k += 1) { const x = L[k] || {}; const label = ftTxt(typeof x === 'string' ? x : x.label, FT_MAX.label); if (!label) return { msg: `Niveau ${k + 1} : donnez-lui un nom.`, champ: `${chemin}.${k}` };
    if (out.some((y) => norm(y.label) === norm(label))) return { msg: `Le niveau « ${label} » figure deux fois.`, champ: `${chemin}.${k}` }; const c = typeof x === 'string' ? '' : String(x.couleur || ''); if (c && !ftCouleur(c)) return { msg: `Niveau ${k + 1} : couleur invalide (#RRVVBB attendu).`, champ: `${chemin}.${k}` };
    out.push({ label, couleur: ftCouleur(c) }); }
  return { niveaux: out };
}
function ftCritereNorm(c0, chemin, ids) {
  const c = c0 || {}; const type = [...FT_TYPES, ...FT_SPECIAUX].some((t) => t[0] === c.type) ? c.type : ''; if (!type) return { msg: 'Choisissez le type du critère.', champ: `${chemin}.type` };
  const label = ftTxt(c.label, FT_MAX.label); if (!label) return { msg: 'Donnez un nom au critère.', champ: `${chemin}.label` };
  const ref = c.ref && degCritere(c.ref) ? c.ref : ''; let id = ftTxt(c.id, 40).replace(/[^\w-]/g, '');
  if (!id || ids.has(id) || (!ref && degCritere(id) && !FT_SPECIAUX.some((t) => t[0] === type))) { let n = 1; while (ids.has(`c${n}`)) n += 1; id = `c${n}`; }
  if (FT_SPECIAUX.some((t) => t[0] === type)) id = type === 'commentaire' ? 'commentaire' : type;
  if (ids.has(id)) return { msg: `« ${label} » : cet élément figure déjà dans la fiche.`, champ: `${chemin}.type` }; ids.add(id);
  const out = { id, ...(ref ? { ref } : {}), label, type, expert: !!c.expert, obligatoire: !!c.obligatoire, aide: ftTxt(c.aide, FT_MAX.aide), ...(FT_SI.some((s) => s[0] === c.si && s[0]) ? { si: c.si } : {}) };
  if (type === 'echelle') {
    if (c.parFamille && typeof c.parFamille === 'object') { const pf = {}; for (const f of ['blanc', 'rose', 'rouge']) { if (!c.parFamille[f]) continue; const r = ftNiveauxNorm(c.parFamille[f], `${chemin}.parFamille.${f}`); if (r.msg) return r; pf[f] = r.niveaux; } if (Object.keys(pf).length) out.parFamille = pf; }
    if (c.niveaux || (!ref && !out.parFamille)) { const r = ftNiveauxNorm(c.niveaux, `${chemin}.niveaux`); if (r.msg) return r; out.niveaux = r.niveaux; }
    // critère d'origine dont le nombre de niveaux change : devient un critère de l'exploitation (ses valeurs ne se comparent plus à l'échelle d'origine)
    if (ref && out.niveaux) { const m = degCritere(ref); const L = m && !m.echelleParCouleur ? DG_ECHELLES[m.echelle] || [] : null; if (L && L.length !== out.niveaux.length) { delete out.ref; ids.delete(id); let n = 1; while (ids.has(`c${n}`)) n += 1; out.id = `c${n}`; ids.add(out.id); } }
    if (c.couleurs) out.couleurs = true;
  }
  if (type === 'nombre') { const mi = c.min === '' || c.min == null ? null : c.min; const ma = c.max === '' || c.max == null ? null : c.max; if (mi != null && !hasNum(mi)) return { msg: 'Minimum : nombre attendu.', champ: `${chemin}.min` }; if (ma != null && !hasNum(ma)) return { msg: 'Maximum : nombre attendu.', champ: `${chemin}.max` };
    if (mi != null && ma != null && num(mi) >= num(ma)) return { msg: 'Le maximum doit dépasser le minimum.', champ: `${chemin}.max` }; if (mi != null) out.min = num(mi); if (ma != null) out.max = num(ma); out.unite = ftTxt(c.unite, 16); out.decimales = Math.max(0, Math.min(3, Number.isInteger(c.decimales) ? c.decimales : 1)); }
  if (type === 'choix') { const O = (Array.isArray(c.options) ? c.options : []).map((x) => ftTxt(x, FT_MAX.label)).filter(Boolean); if (O.length < 2) return { msg: 'Une liste a au moins deux choix.', champ: `${chemin}.options` };
    if (O.length > FT_MAX.options) return { msg: `Au plus ${FT_MAX.options} choix.`, champ: `${chemin}.options` }; if (new Set(O.map(norm)).size !== O.length) return { msg: 'Un choix figure deux fois dans la liste.', champ: `${chemin}.options` }; out.options = O; out.multiple = !!c.multiple; }
  if (c.ancien) out.ancien = true; if (c.plus) out.plus = true;
  const cond = ftCondNorm(c.cond); if (cond) out.cond = ftCondEcrire(cond); // 0.126.0-alpha.1 : forme gardée (étape) ; 0.123.0-alpha.1 : critère affiché selon une condition (contrôlée par ftCondControle)
  return { c: out };
}
function ftFamillesNorm(L, chemin, avecCause) {
  if (L == null) return { familles: null }; if (!Array.isArray(L)) return { msg: 'Liste invalide.', champ: chemin }; if (L.length > FT_MAX.familles) return { msg: `Au plus ${FT_MAX.familles} familles.`, champ: chemin };
  const out = []; const ids = new Set();
  for (let i = 0; i < L.length; i += 1) { const f = L[i] || {}; const label = ftTxt(f.label, FT_MAX.label); if (!label) return { msg: `Famille ${i + 1} : donnez-lui un nom.`, champ: `${chemin}.${i}.label` };
    let id = ftTxt(f.id, 40).replace(/[^\w-]/g, ''); if (!id || ids.has(id)) { let n = 1; while (ids.has(`f${n}`)) n += 1; id = `f${n}`; } ids.add(id);
    const D = uniq((Array.isArray(f.descripteurs) ? f.descripteurs : []).map((x) => ftTxt(String(x).replace(/:/g, ' '), FT_MAX.label)).filter(Boolean)); if (D.length > FT_MAX.descripteurs) return { msg: `Au plus ${FT_MAX.descripteurs} descripteurs par famille.`, champ: `${chemin}.${i}.descripteurs` };
    out.push({ id, label, descripteurs: D, ...(f.masque ? { masque: true } : {}), ...(avecCause ? { cause: ftTxt(f.cause, FT_MAX.aide) } : {}) }); }
  return { familles: out };
}
function ftNorm(db, s, id) {
  const nom = ftTxt(s.nom, FT_MAX.nom); if (!nom) return { msg: 'Donnez un nom à la fiche.', champ: 'nom' };
  if (fichesDegustation(db).some((f) => f.id !== id && norm(f.nom) === norm(nom)) || Object.values(DG_FICHES).some((f) => norm(f.label) === norm(nom))) return { msg: `Une fiche s’appelle déjà « ${nom} ».`, champ: 'nom' };
  const b = s.bareme || {}; if (!hasNum(b.total) || num(b.total) <= 0 || num(b.total) > FT_MAX.total) return { msg: `Note maximale : nombre entre 1 et ${FT_MAX.total}.`, champ: 'bareme.total' };
  const P0 = Array.isArray(b.parties) ? b.parties : []; if (P0.length > FT_MAX.parties) return { msg: `Au plus ${FT_MAX.parties} parties notées.`, champ: 'bareme.parties' };
  const parties = []; for (let i = 0; i < P0.length; i += 1) { const p = P0[i] || {}; const label = ftTxt(p.label, FT_MAX.label); if (!label) return { msg: `Partie ${i + 1} : donnez-lui un nom.`, champ: `bareme.parties.${i}.label` };
    if (!hasNum(p.max) || num(p.max) <= 0) return { msg: `« ${label} » : note maximale positive attendue.`, champ: `bareme.parties.${i}.max` };
    let pid = ftTxt(p.id, 30).replace(/[^\w-]/g, ''); if (!pid || parties.some((x) => x.id === pid)) { let n = 1; while (parties.some((x) => x.id === `p${n}`)) n += 1; pid = `p${n}`; } parties.push({ id: pid, label, max: num(p.max) }); }
  const total = num(b.total); if (parties.length && Math.abs(parties.reduce((a, p) => a + p.max, 0) - total) > 1e-6) return { msg: `Les parties notées font ${fmt(parties.reduce((a, p) => a + p.max, 0))} : elles doivent faire la note maximale (${fmt(total)}).`, champ: 'bareme.parties' };
  const R0 = Array.isArray(s.rubriques) ? ftAvecConditions(s).rubriques : []; if (!R0.length) return { msg: 'Ajoutez au moins une rubrique.', champ: 'rubriques' }; if (R0.length > FT_MAX.rubriques) return { msg: `Au plus ${FT_MAX.rubriques} rubriques.`, champ: 'rubriques' };
  const ids = new Set(); const rids = new Set(); const rubriques = []; let nc = 0;
  for (let i = 0; i < R0.length; i += 1) { const r = R0[i] || {}; const label = ftTxt(r.label, FT_MAX.label); if (!label) return { msg: `Rubrique ${i + 1} : donnez-lui un nom.`, champ: `rubriques.${i}.label` };
    let rid = ftTxt(r.id, 30).replace(/[^\w-]/g, ''); if (!rid || rids.has(rid)) { let n = 1; while (rids.has(`r${n}`)) n += 1; rid = `r${n}`; } rids.add(rid);
    const C = []; for (let j = 0; j < (Array.isArray(r.criteres) ? r.criteres : []).length; j += 1) { const x = ftCritereNorm(r.criteres[j], `rubriques.${i}.criteres.${j}`, ids); if (x.msg) return x; C.push(x.c); nc += 1; }
    if (nc > FT_MAX.criteres) return { msg: `Au plus ${FT_MAX.criteres} critères par fiche.`, champ: `rubriques.${i}.criteres` };
    rubriques.push({ id: rid, label, icone: FT_ICONES.includes(r.icone) ? r.icone : '◉', aide: ftTxt(r.aide, FT_MAX.aide), expert: !!r.expert, criteres: C }); }
  if (!nc) return { msg: 'Ajoutez au moins un critère.', champ: 'rubriques' };
  const cc = ftCondControle({ rubriques }); if (cc) return cc;
  const simple = rubriques.some((r) => !r.expert && r.criteres.some((c) => !c.expert)); if (!simple) return { msg: 'La fiche simplifiée est vide : marquez au moins un critère « simplifiée et expert ».', champ: 'rubriques' };
  const A = ftFamillesNorm(s.aromes, 'aromes', false); if (A.msg) return A; const D = ftFamillesNorm(s.defauts, 'defauts', true); if (D.msg) return D;
  const pr = s.presentation || {}; const coul = String(pr.couleur || ''); if (coul && !ftCouleur(coul)) return { msg: 'Couleur de la fiche imprimée invalide (#RRVVBB attendu).', champ: 'presentation.couleur' };
  const conditions = {}; rubriques.forEach((r) => r.criteres.forEach((c) => { if (c.cond) conditions[c.id] = c.cond; })); // 0.123.0-alpha.1 : copie relue par ftAvecConditions
  return { f: { nom, description: ftTxt(s.description, FT_MAX.description), base: DG_FICHES[s.base] ? s.base : 'complete', effervescent: !!s.effervescent, bareme: { total, parties }, niveauDefaut: ftNiveau(s.niveauDefaut),
    rubriques, aromes: A.familles, defauts: D.familles, intensiteDescripteurs: !!s.intensiteDescripteurs,
    presentation: { titre: ftTxt(pr.titre, 120), entete: ftTxt(pr.entete, FT_MAX.entete), pied: ftTxt(pr.pied, FT_MAX.entete), couleur: ftCouleur(coul) }, ...(Object.keys(conditions).length ? { conditions } : {}) } };
}
function ftSave(db, s, id, uid) {
  const old = id ? ftDe(db, id) : null; if (id && !old) return fail('Fiche de dégustation introuvable.');
  if (!old && fichesDegustation(db).length >= FT_MAX.fiches) return fail(`Au plus ${FT_MAX.fiches} fiches de dégustation.`);
  const r = ftNorm(db, s || {}, id); if (r.msg) return fail(r.msg, { champ: r.champ });
  const now = new Date().toISOString(); if (!Array.isArray(db.fichesDegustation)) db.fichesDegustation = [];
  if (old) { delete old.conditions; Object.assign(old, r.f, { maj: now, majPar: uid || '' }); return okr({ id: old.id }); }
  const nid0 = nid(db, 'ft'); db.fichesDegustation.push({ id: nid0, ...r.f, par: uid || '', le: now, maj: now }); return okr({ id: nid0 });
}
function ftDelete(db, id) { if (!ftDe(db, id)) return fail('Fiche de dégustation introuvable.'); db.fichesDegustation = fichesDegustation(db).filter((f) => f.id !== id); return okr(); }
const ftUsage = (db, id) => ((db && db.degustations) || []).filter((d) => d && d.ficheTypeId === id).length;
// copie modifiable d'une fiche d'origine ou d'une fiche type (nom rendu unique)
function ftCopie(db, source) {
  const def = ftDef(db, source); const c = JSON.parse(JSON.stringify(def)); ['id', 'origine', 'par', 'le', 'maj', 'majPar'].forEach((k) => delete c[k]);
  let nom = `${def.nom} (copie)`; let n = 2; while (fichesDegustation(db).some((f) => norm(f.nom) === norm(nom))) { nom = `${def.nom} (copie ${n})`; n += 1; }
  c.nom = nom; c.base = def.base || 'complete'; if (def.origine) c.niveauDefaut = 'simple'; // copie d'une fiche d'origine : fiche simplifiée proposée, comme une nouvelle séance
  if (def.origine) { c.aromes = degAromes(db).map((f) => ({ id: f.id, label: f.label, descripteurs: f.descripteurs })); c.defauts = degDefauts(db).map((f) => ({ id: f.id, label: f.label, descripteurs: f.descripteurs, cause: f.cause })); }
  return c;
}
// fiche vide prête à remplir (une rubrique, la note et l'avis)
const ftVide = () => ({ nom: '', description: '', base: 'complete', effervescent: false, bareme: { total: 20, parties: [] }, niveauDefaut: 'simple', intensiteDescripteurs: false, aromes: null, defauts: null, presentation: { titre: '', entete: '', pied: '', couleur: '' },
  rubriques: [{ id: 'r1', label: 'Impressions', icone: '🌿', aide: '', expert: false, criteres: [{ id: 'c1', label: 'Intensité', type: 'echelle', expert: false, obligatoire: false, aide: '', niveaux: [{ label: 'Faible', couleur: '' }, { label: 'Moyenne', couleur: '' }, { label: 'Intense', couleur: '' }] }] },
    { id: 'note', label: 'Note', icone: '★', aide: '', expert: false, criteres: [{ id: 'note', label: 'Note globale', type: 'note', expert: false, obligatoire: false, aide: '' }, { id: 'commentaire', label: 'Commentaires', type: 'commentaire', expert: false, obligatoire: false, aide: '' }, { id: 'decision', label: 'Avis', type: 'decision', expert: false, obligatoire: false, aide: '' }] }] });
// fiches proposées à la création d'une séance : d'origine, puis celles de l'exploitation
const ftChoix = (db) => [...Object.entries(DG_FICHES).map(([id, f]) => ({ id, nom: f.label, origine: true })), ...fichesDegustation(db).map((f) => ({ id: f.id, nom: f.nom, origine: false }))];
// copie de la fiche type gardée dans une séance (sans traces d'enregistrement)
const ftInstantane = (f) => { const c = JSON.parse(JSON.stringify(f)); ['par', 'le', 'maj', 'majPar'].forEach((k) => delete c[k]); return c; };
// résumé d'une fiche : nombre de critères par niveau
function ftResume(db, x) { const def = ftDef(db, x); const C = def.rubriques.flatMap((r) => r.criteres.map((c) => ({ ...c, rubExpert: r.expert }))).filter((c) => !c.ancien); const s = C.filter((c) => !c.expert && !c.rubExpert).length; return { simple: s, expert: C.length, rubriques: def.rubriques.length, bareme: ftBareme(def).label }; }
/* ---------- critères affichés selon une condition (0.123.0-alpha.1) ----------
   Choix validé « comme les formulaires » : valeur d'un autre critère de la fiche, couleur du vin ; « toutes » ou « au moins une » condition.
   critère.cond = { mode: 'toutes' | 'une', conditions: [{ type: 'champ', cle: <id d'un critère>, test, valeur?, valeurs? } | { type: 'couleur', valeurs }] }
   (même forme que les champs conditionnels des formulaires, 14d) ; un critère caché n'est jamais exigé, une valeur déjà saisie est gardée.
   Une version antérieure garde le réglage (champ inconnu) et affiche le critère toujours. */
// 0.126.0-alpha.1 : aussi la revendication du vin, l'étape de la séance et la phase du vin (choix validé « les trois ») — contexte de
// l'échantillon dégusté : degEchContexte (16zh) ; une version antérieure ignore ces conditions (elle les retire du réglage qu'elle réenregistre)
const FT_COND_TYPES = ['champ', 'couleur', 'revendication', 'etape', 'phase'];
/* 0.126.0-alpha.1 : une condition sur l'étape est GARDÉE sous la forme d'une valeur de champ (« __etape » est l'un de …) — une version
   antérieure (0.123 à 0.125) ne connaît pas le type « etape » et s'arrêtait sur lui ; elle lit ce champ comme vide et cache le critère.
   ftCondLire : forme gardée → forme de travail (type « etape »), sans rien écarter (éditeur) ; ftCondEcrire : l'inverse */
const FT_COND_ETAPE = '__etape';
const ftCondLire = (x) => (x && Array.isArray(x.conditions) ? { ...x, conditions: x.conditions.map((c) => (c && c.type === 'champ' && c.cle === FT_COND_ETAPE ? { type: 'etape', valeurs: Array.isArray(c.valeurs) ? c.valeurs : [] } : c)) } : x);
const ftCondEcrire = (x) => (x && Array.isArray(x.conditions) ? { ...x, conditions: x.conditions.map((c) => (c && c.type === 'etape' ? { type: 'champ', cle: FT_COND_ETAPE, test: 'parmi', valeurs: c.valeurs || [] } : c)) } : x);
const ftCondNorm = (x) => { const n = fcNorm(ftCondLire(x)); if (!n) return null; const C = n.conditions.filter((c) => FT_COND_TYPES.includes(c.type) && (c.type !== 'couleur' || c.valeurs.every((v) => DG_FAMILLES.includes(v)))); return C.length ? { mode: n.mode, conditions: C } : null; };
// critères d'une fiche qui peuvent servir de condition : { cle, label, nature, options? [[valeur, libellé]] } (valeurs gardées : rang d'une échelle ou d'une liste)
function ftCondCibles(def) {
  const out = []; ((def && def.rubriques) || []).forEach((r) => (r.criteres || []).forEach((c) => {
    if (!c || c.ancien) return; const o = { cle: c.id, label: c.label };
    if (c.type === 'echelle') { const N = ftNiveaux(c, 'blanc') || []; if (N.length) out.push({ ...o, nature: 'choix', options: N.map((x, i) => [String(i), x.label]) }); }
    else if (c.type === 'nombre' || c.type === 'note') out.push({ ...o, nature: 'nombre' });
    else if (c.type === 'ouinon') out.push({ ...o, nature: 'case' });
    else if (c.type === 'choix') out.push({ ...o, nature: c.multiple ? 'multi' : 'liste', options: (c.options || []).map((x, i) => [String(i), x]) });
    else if (c.type === 'decision') out.push({ ...o, nature: 'liste', options: DG_DECISIONS.map((x) => [x[0], x[1]]) });
    else if (c.type === 'texte' || c.type === 'texteLong') out.push({ ...o, nature: 'texte' });
  }));
  return out;
}
// contrôle des conditions d'une fiche : critère visé présent, pas lui-même, test permis, pas de boucle
function ftCondControle(def) {
  const cibles = ftCondCibles(def); const C = (def.rubriques || []).flatMap((r) => r.criteres || []).map((c) => (c && c.cond ? { ...c, cond: ftCondNorm(c.cond) } : c)); const nom = (id) => ((C.find((c) => c.id === id) || {}).label || id);
  const chemin = (id) => { for (let i = 0; i < def.rubriques.length; i += 1) { const j = def.rubriques[i].criteres.findIndex((c) => c.id === id); if (j >= 0) return `rubriques.${i}.criteres.${j}.cond`; } return 'rubriques'; };
  const dep = (id) => (((C.find((c) => c.id === id) || {}).cond || {}).conditions || []).filter((x) => x.type === 'champ').map((x) => x.cle);
  for (const c of C.filter((x) => x && x.cond)) {
    for (const k of c.cond.conditions.filter((x) => x.type === 'champ')) {
      if (k.cle === c.id) return { msg: `Condition de « ${c.label} » : un critère ne peut pas dépendre de lui-même.`, champ: chemin(c.id) };
      const t = cibles.find((x) => x.cle === k.cle); if (!t) return { msg: `Condition de « ${c.label} » : le critère visé n’existe pas dans cette fiche.`, champ: chemin(c.id) };
      if (!(FC_TESTS_NATURE[t.nature] || []).includes(k.test)) return { msg: `Condition de « ${c.label} » : ce test ne convient pas au critère « ${t.label} ».`, champ: chemin(c.id) };
    }
    const vus = new Set(); const pile = [...dep(c.id)]; while (pile.length) { const x = pile.pop(); if (x === c.id) return { msg: `Les conditions de « ${nom(c.id)} » tournent en rond (un critère dépend, par un autre, de lui-même).`, champ: chemin(c.id) }; if (vus.has(x)) continue; vus.add(x); pile.push(...dep(x)); }
  }
  return null;
}
/* état des conditions pour une fiche en cours : actif(id) = le critère s'affiche (et peut être exigé). criteres = critères de ftCriteres
   (avec cle et cond) ; f = { valeurs, valeursPlus, note, decision } ; couleur = famille du vin (échantillon, ou famille choisie dans la fiche). */
function ftCondEtat(criteres, f, couleur, ctx) {
  const F = f || {}; const plat = {}; const champs = {};
  (criteres || []).forEach((c) => { if (c.cond) champs[c.id] = { si: c.cond };
    plat[c.id] = c.type === 'note' || c.ftType === 'note' ? F.note : c.type === 'decision' ? F.decision : c.ftType === 'commentaire' ? F.commentaire : ((F[c.cle || 'valeurs'] || {})[c.id] !== undefined ? (F[c.cle || 'valeurs'] || {})[c.id] : ((F.valeurs || {})[c.id] !== undefined ? F.valeurs[c.id] : (F.valeursPlus || {})[c.id])); });
  const X = ctx || {}; // 0.126.0-alpha.1 : contexte de l'échantillon (revendications, étape, phases) ; inconnu = condition non remplie
  const E = fcEtat({ champs, perso: [] }, '', plat, { couleurs: DG_FAMILLES.includes(couleur) ? [couleur] : ['blanc'], phases: X.phases || [], qualifs: X.qualifs || [], etapes: X.etape ? [X.etape] : [] });
  return { actif: (id) => (champs[id] ? E.actif(id) : true), conditionne: (id) => !!champs[id] };
}
// phrase d'une condition (liste des critères de l'éditeur, impression) : « si Effervescence est l'un de Fine, Très fine »
function ftCondTexte(def, cond) {
  const n = ftCondNorm(cond); if (!n) return ''; const cibles = ftCondCibles(def); const testL = (t) => (FC_TESTS.find((x) => x[0] === t) || [t, t])[1];
  const val = (t, v) => ((t && t.options ? (t.options.find((o) => o[0] === String(v)) || [v, v])[1] : v));
  return `si ${n.conditions.map((c) => { if (c.type === 'couleur') return `vin ${c.valeurs.map((v) => (OP_COULEURS.find((y) => y[0] === v) || [v, v])[1]).join(' ou ')}`;
    if (c.type === 'revendication') return `revendication ${c.valeurs.map((v) => qLabel(v)).join(' ou ')}`; // 0.126.0-alpha.1
    if (c.type === 'etape') return `étape ${c.valeurs.map((v) => degEtape(v).court).join(' ou ')}`;
    if (c.type === 'phase') return `phase ${c.valeurs.map((v) => (OP_PHASES.find((y) => y[0] === v) || [v, v])[1]).join(' ou ')}`;
    const t = cibles.find((x) => x.cle === c.cle); return `${t ? t.label : c.cle} ${testL(c.test)}${c.valeur != null ? ` ${val(t, c.valeur)}` : ''}${c.valeurs ? ` ${c.valeurs.map((v) => val(t, v)).join(', ')}` : ''}`; }).join(n.mode === 'une' ? ' ou ' : ' et ')}`;
}
/* ---------- niveau proposé à un dégustateur : son dernier choix sur l'appareil, sinon celui de la séance ---------- */
const ftNiveauCle = (d, dg) => (dg && dg.uid ? `u:${dg.uid}` : dg && dg.operateurId ? `o:${dg.operateurId}` : `n:${norm((dg && dg.nom) || '')}`);
// défaut : séance d'avant 0.122 (sans fiche proposée) → selon l'appel (affichage détaillé du profil : expert, sinon simplifiée), sinon expert
function ftNiveauPropose(d, dg, memo, defaut) { const m = memo && memo[ftNiveauCle(d, dg)]; if (m === 'simple' || m === 'expert') return m; const v = ((d && d.evaluations) || []).find((x) => dg && x.degustateurId === dg.id && x.niveau); if (v) return ftNiveau(v.niveau); return d && d.niveauDefaut ? ftNiveau(d.niveauDefaut) : ftNiveau(defaut); }
/* ---------- échange de fiches entre exploitations ---------- */
function ftExporter(db, ids, maintenant) {
  const F = fichesDegustation(db).filter((f) => !ids || ids.includes(f.id)).map((f) => { const c = ftInstantane(f); delete c.id; return { cle: f.id, ...c }; });
  return { format: FT_ECHANGE_FORMAT, version: FT_ECHANGE_VERSION, appVersion: APP_VERSION, le: maintenant || new Date().toISOString(), fiches: F };
}
function ftLire(texte) {
  if (String(texte || '').length > FT_ECHANGE_MAX_OCTETS) return fail('Fichier trop volumineux pour des fiches de dégustation.');
  let o; try { o = JSON.parse(texte); } catch (e) { return fail('Ce fichier ne contient pas de fiches de dégustation d’Œnotrack.'); }
  if (!o || o.format !== FT_ECHANGE_FORMAT || !Array.isArray(o.fiches)) return fail('Ce fichier ne contient pas de fiches de dégustation d’Œnotrack.');
  if (num(o.version) > FT_ECHANGE_VERSION) return fail('Ces fiches ont été exportées par une version plus récente d’Œnotrack : mettez l’application à jour pour les importer.');
  return okr({ data: { ...o, fiches: o.fiches.filter((x) => x && typeof x === 'object') } });
}
// revue avant import : une ligne par fiche (ajout, remplacement d'une fiche du même nom, identique, refusée)
function ftAnalyser(db, data) {
  return (data.fiches || []).map((f, i) => { const cle = `f:${i}`; const nom = ftTxt(f.nom, FT_MAX.nom); const ex = fichesDegustation(db).find((x) => norm(x.nom) === norm(nom));
    const r = ftNorm({ fichesDegustation: [] }, f, null); if (r.msg) return { cle, nom: nom || `Fiche ${i + 1}`, action: 'refus', motif: r.msg, coche: false };
    if (Object.values(DG_FICHES).some((x) => norm(x.label) === norm(nom))) return { cle, nom, action: 'refus', motif: 'Ce nom est celui d’une fiche d’origine : renommez la fiche avant de l’exporter.', coche: false };
    if (ex) { const a = JSON.stringify(ftNorm({ fichesDegustation: [] }, ex, null).f); return a === JSON.stringify(r.f) ? { cle, nom, action: 'identique', cible: ex.id, coche: false } : { cle, nom, action: 'remplacement', cible: ex.id, coche: true }; }
    return { cle, nom, action: 'ajout', coche: true }; });
}
function ftImporter(db, data, cles, uid) {
  const L = ftAnalyser(db, data); let ajoutees = 0; let remplacees = 0;
  for (const l of L.filter((x) => cles.includes(x.cle))) { if (l.action === 'refus') return fail(`« ${l.nom} » : ${l.motif}`); if (l.action === 'identique') continue;
    const f = data.fiches[Number(l.cle.slice(2))]; const r = ftSave(db, f, l.action === 'remplacement' ? l.cible : null, uid); if (!r.ok) return fail(`« ${l.nom} » : ${r.msg}`); if (l.action === 'ajout') ajoutees += 1; else remplacees += 1; }
  return okr({ ajoutees, remplacees });
}
