/* ============ FICHES D'ENREGISTREMENT : CHAMPS DES FORMULAIRES (0.179.0-alpha.1) ============
   Un modèle de fiche qui n'a pas été personnalisé reçoit, à l'impression, les champs du formulaire de l'opération (formulaire d'origine 0.96
   et champs ajoutés par l'exploitation), préremplis avec ce qui est déjà saisi :
   - une colonne à écrire du modèle qui porte le même nom qu'un champ (« Durée (min) », « Turbidité avant »…) est préremplie par ce champ ;
   - trois champs au plus rejoignent le tableau principal quand il a une ligne par cuve ou par lot ; au-delà, un tableau « Relevés de
     l'opération » (huit champs au plus par tableau) ; les champs propres à chaque moût ont leur tableau, une ligne par moût ;
   - la condition d'affichage d'un champ est écrite à côté de son nom (« si … »).
   Un modèle personnalisé (db.modelesFiches) n'est jamais complété : ses colonnes restent celles choisies par l'exploitation. */
const FICHE_CH_LIGNE = ['cuvaison', 'cuve', 'etape', 'mutage', 'cuveClose', 'sortie', 'casse', 'reprise', 'suivi', 'habillage']; // tableaux d'une ligne par élément
const FICHE_CH_MAX = 3; const FICHE_CH_COLS = 14; const FICHE_CH_TABLE = 8;
const fcLeaf = (cols) => { const L = String(cols || '').split('\n').filter((x) => x.trim()); return L.map((raw, i) => { const d = Math.floor(raw.match(/^\s*/)[0].length / 2); const n = L[i + 1]; return { raw, d, feuille: !n || Math.floor(n.match(/^\s*/)[0].length / 2) <= d }; }); };
const fcBase = (h) => norm(String(h || '').replace(/\{[^}]*\}/g, '').replace(/\([^)]*\)/g, '')).replace(/[^a-z0-9]+/g, ' ').trim();
// intitulé d'une colonne : libellé et unité(s) du champ
const ficheChEntete = (p) => { const u = p.type === 'duree' ? dureeUnites(p).join(', ') : p.unite || ''; return String(`${p.label}${u ? ` (${u})` : ''}`).replace(/[{}\n]/g, ' ').trim(); };
// opérations (formulaires) d'une fiche : celles de ses éléments, sinon celle du modèle quand il n'en a qu'une
function ficheCats(tpl, sts) {
  const L = uniq((sts || []).filter((s) => s && !s.vierge).map((s) => (s.f && s.f.sousType) || (s.entite ? '' : s.type)).filter(Boolean));
  return L.length ? L : (tpl && (tpl.types || []).length === 1 ? [tpl.types[0]] : []);
}
// champs à porter sur la fiche : ceux du formulaire de chaque opération ; un champ d'origine rangé dans « Plus de relevés » seulement s'il est rempli
function ficheChamps(db, cats, remplis) {
  const vus = new Set(); const out = [];
  (cats || []).forEach((c) => formulaireDe(db, c).perso.forEach((p) => { const cle = `cf${p.id}`; const plein = !!(remplis && remplis.has(cle)); if (vus.has(p.id)) return; if (((p.origine && p.replie) || p.type === 'calcul') && !plein) return; vus.add(p.id); out.push(p); }));
  return out;
}
// clés des champs déjà remplis dans les éléments de la fiche
function ficheRemplis(db, sts) {
  const S = new Set();
  (sts || []).forEach((s) => { if (!s || s.vierge || !s.f || (s.entite && s.entite !== 'habillage')) return; const a = champsAtomes(db, s.type, s.f); Object.keys(a).forEach((k) => { if (a[k]) S.add(k); }); });
  return S;
}
// modèle complété (jamais un modèle personnalisé ni une copie) ; mêmes titres, même présentation
function ficheCompleter(db, tpl, cats, remplis) {
  if (!tpl || tpl._perso || !(cats || []).length) return tpl;
  const T = (tpl.tableaux || []).map((t) => ({ ...t })); const cles = new Set(); const lire = (x) => { const re = /\{(\w+)\}/g; let m; while ((m = re.exec(String(x || '')))) cles.add(m[1]); }; T.forEach((t) => lire(t.cols)); (tpl.champs || []).forEach(lire);
  let P = ficheChamps(db, cats, remplis).filter((p) => !cles.has(`cf${p.id}`)); if (!P.length) return tpl;
  const mouts = P.filter((p) => p.ligne); P = P.filter((p) => !p.ligne);
  // 1. colonnes à écrire du même nom
  T.forEach((t) => {
    if (!FICHE_CH_LIGNE.includes(t.fill) && !['traitements', 'levurage', 'mouvements', 'filtration', 'debourbage'].includes(t.fill)) return; let pere = '';
    t.cols = fcLeaf(t.cols).map((l) => { if (l.d === 0) pere = l.feuille ? '' : fcBase(l.raw); if (!l.feuille || /\{\w+\}\s*$/.test(l.raw)) return l.raw; const h = [l.d ? pere : '', fcBase(l.raw)].filter(Boolean).join(' '); if (!h) return l.raw;
      const D = P.filter((p) => p.type === 'duree'); const p = P.find((x) => fcBase(x.label) === h) || (h === 'duree' && D.length === 1 ? D[0] : null); if (!p) return l.raw;
      P = P.filter((x) => x !== p); return `${l.raw.replace(/\s+$/, '')} {cf${p.id}}`; }).join('\n');
  });
  // 2. quelques champs : colonnes du tableau principal, avant « Observations » et « Visa »
  if (P.length && P.length <= FICHE_CH_MAX) {
    const t = T.find((x) => FICHE_CH_LIGNE.includes(x.fill)); const L = t ? fcLeaf(t.cols) : [];
    if (t && L.filter((l) => l.feuille).length + P.length <= (tpl.orientation === 'portrait' ? 9 : FICHE_CH_COLS)) {
      let i = L.length; while (i > 0 && L[i - 1].d === 0 && L[i - 1].feuille && /^(observations?|visa)\b/.test(fcBase(L[i - 1].raw))) i -= 1;
      const R = L.map((l) => l.raw); R.splice(i, 0, ...P.map((p) => `${ficheChEntete(p)} {cf${p.id}}`)); t.cols = R.join('\n'); P = [];
    }
  }
  // 3. sinon un tableau à part ; champs de chaque moût : une ligne par moût
  const hab = cats.every((c) => c === 'habillage' || c === 'carton'); const plus = [];
  const table = (titre, fill, tete, L, lignes) => { const N = tpl.orientation === 'portrait' ? 5 : FICHE_CH_TABLE; for (let k = 0; k < L.length; k += N) plus.push({ titre: k ? `${titre} (suite)` : titre, fill, lignes, zebre: false, fixes: '', cols: [...tete, ...L.slice(k, k + N).map((p) => `${ficheChEntete(p)} {cf${p.id}}`)].join('\n') }); };
  if (P.length) table('Relevés de l’opération', 'releves', hab ? ['Lot {code}'] : ['Cuve {cuve}', 'Lot {code}'], P, 1);
  if (mouts.length) table('Relevés de chaque moût', 'moutChamps', ['Compart. {comp}', 'N° de lot {numLot}'], mouts, 4);
  return { ...tpl, tableaux: [...T, ...plus], completee: true };
}
// lignes des deux tableaux ajoutés
function ficheLignesChamps(db, st, fill) {
  const f = st.f || {}; const o = st.op || f; const Rd = st.Rd; const rows = [];
  if (fill === 'moutChamps') {
    if (st.type !== 'entree_mout') return rows; const perso = formulaireDe(db, f.sousType || st.type).perso;
    (f.entrees || []).forEach((e, i) => { const ch = Array.isArray(e.champs) ? e.champs : ligneChampsValeurs(perso, e, e.champsAv); const x = { comp: e.compartiment || String(i + 1), numLot: String(e.numLot || ''), ech: '☐' }; ch.forEach((c) => { if (c && c.id) x[`cf${c.id}`] = champValeurTexte(c); }); if (ch.length || (e.dests || []).some((d) => d && (d.contenantId || num(d.volL) > 0))) rows.push(x); });
    return rows;
  }
  if (st.entite) { if (st.entite === 'habillage') rows.push({ code: f.code || '', ech: '☐' }); return rows; }
  let cuves = []; let lots = []; const s = { type: st.type, ...o };
  if (Rd) { try { cuves = opConts(s, Rd); const p = o.portionId ? Rd.portions[o.portionId] : null; lots = p ? [p.lotId] : opLots(s, Rd); } catch (e) { cuves = []; } }
  const code = uniq(lots.map((id) => fcLot(db, Rd, id).code).filter(Boolean)).join(', ') || f.code || '';
  rows.push({ cuve: cuves.map((c) => fcCont(db, c)).filter(Boolean).join(', '), code, ech: '☐' }); return rows;
}
// condition d'affichage de chaque champ d'une fiche : { clé de la colonne: 'si …' } ; écrite seulement si elle vaut pour toutes les opérations de la fiche
const FICHE_CH_STD = { immat: 'immat', document: 'ref', destinataire: 'destinataire', tempVisee: 'tempC', temp: 'tempC', densite: 'densite', jours: 'jours', methode: 'methodeId', equipement: 'equipementIds', dosage: 'dosageGL', titre: 'titre', pression: 'pression', pressionVisee: 'pressionVisee', nbCartons: 'nbCartons', parCarton: 'parCarton', dest: 'destinataire', numLot: 'e.numLot', comp: 'e.compartiment', cru: 'e.cruId', parcelle: 'e.parcelleId', analyses: 'e.analyses', partenaires: 'e.apporteurs' };
function ficheConditions(db, cats) {
  const out = {}; const n = (cats || []).length; if (!n) return out; const vu = {};
  cats.forEach((c) => { const cat = formulaireCat(db, c); const type = formulaireTypePropre(c) || cat.base || c; const cfg = formulaireDe(db, c); const std = champsStd(type).map((s) => s.k);
    const L = [...cfg.perso.map((p) => [`cf${p.id}`, `perso:${p.id}`]), ...Object.keys(FICHE_CH_STD).filter((k) => std.includes(FICHE_CH_STD[k])).map((k) => [k, FICHE_CH_STD[k]])];
    L.forEach(([k, cle]) => { const t = fcTexteDe(db, c, type, cle); (vu[k] = vu[k] || []).push(t); }); });
  Object.keys(vu).forEach((k) => { if (vu[k][0] && vu[k].every((t) => t === vu[k][0])) out[k] = vu[k][0]; });
  return out;
}
