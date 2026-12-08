/* ============ ASSISTANT IA — PLAN DE NETTOYAGE : TOUT LIRE, TOUT REPRENDRE (0.81.0-alpha.1, audit de l'IA, choix validés) ============
   Audit du 05/12/2026 (docs/audit-ia-nettoyage/RAPPORT.md, constats N01–N22) : les procédures de l'exploitation étaient coupées à
   20 000 caractères, ses tableurs refusés, la réponse unique coupée au-delà de 32 000 jetons et plafonnée à 40 lignes. Ici :
   - pages d'un PDF nettoyées (en-têtes et pieds de page répétés retirés, repères « — page n — ») : nettoyagePagesTexte ;
   - tableurs lus feuille par feuille (cellules fusionnées reportées, une tâche par ligne « colonne : valeur ») : nettoyageFeuillesTexte ;
   - documents découpés en parties (pages, feuilles) envoyées à part : iaNettoyageParties ; réponses réunies : iaNettoyagePartiesReunir
     (codes N, L, R, A renumérotés, produits, locaux, règles et actions dédoublonnés, présentation réunie) ;
   - ligne du document qui correspond à une ligne du plan : proposée pour la COMPLÉTER champ par champ (choix validé) :
     iaNettoyageCorrespondance, iaNettoyageComplementChamps ;
   - bilan de la lecture (parties, tâches vues, lignes proposées, refusées, à compléter) : iaNettoyageBilan.
   Fonctions pures, testées en Node (engine.test.js, bloc 124). */

const IA_ND_PARTIE_MAX = 9000; // caractères par partie (une partie = quelques pages ou une feuille)
const IA_ND_PARTIES_MAX = 40; // parties par envoi (au-delà : refus, avec le nombre)
const IA_ND_CONCURRENCE = 3; // parties envoyées en même temps

/* ---------- PDF : pages nettoyées ---------- */
// pages = [texte de chaque page] → texte sans les lignes répétées en tête ou en pied de la plupart des pages, avec repères de page
function nettoyagePagesTexte(pages) {
  const P = (Array.isArray(pages) ? pages : []).map((t) => String(t || '').split('\n'));
  // clé d'une ligne : son texte où seule la pagination est neutralisée — « 3/4 », « 3 sur 4 », « page 3 », « p. 3 » ou un nombre seul
  // sur la ligne, avec le n° de cette page (et le nombre de pages) ; un autre nombre (« soude 2 % », « consigne 4.37 ») reste tel quel
  const cle = (l, i) => {
    const pg = String(i + 1); const tot = String(P.length);
    return l.replace(/(\d+)(\s*(?:\/|sur|of|de|von|di)\s*)(\d+)/gi, (m, a, sep, b) => (a === pg && b === tot ? `#${sep}#` : m))
      .replace(/(page|pages|p\.|pg\.?|seite|pagina|página)(\s*:?\s*)(\d+)/gi, (m, w, sep, a) => (a === pg ? `${w}${sep}#` : m))
      .replace(/^\s*(\d+)\s*$/, (m, a) => (a === pg ? '#' : m)).replace(/\s+/g, ' ').trim();
  };
  const cles = (l, i) => uniq([`=${l.replace(/\s+/g, ' ').trim()}`, `#${cle(l, i)}`]); // texte tel quel (« Version : 2.0 ») ou n° de page neutralisé (« Page : 2 / 13 »)
  const rep = new Set();
  if (P.length >= 3) {
    const n = {}; P.forEach((L, i) => { uniq([...L.slice(0, 8), ...L.slice(-4)].flatMap((l) => cles(l, i)).filter((k) => k.length > 4 || k === '##')).forEach((k) => { n[k] = (n[k] || 0) + 1; }); });
    Object.keys(n).forEach((k) => { if (n[k] >= Math.max(3, Math.ceil(P.length * 0.6))) rep.add(k); });
  }
  const repete = (l, i) => cles(l, i).some((k) => rep.has(k));
  // retirées : seulement des lignes répétées d'un seul tenant depuis le haut (8 au plus) ou depuis le bas (4 au plus) ; en-tête gardé sur la 1re page
  let retire = 0;
  const out = P.map((L, i) => {
    let h = 0; if (i > 0) while (h < Math.min(8, L.length) && (repete(L[h], i) || !L[h].trim())) h += 1;
    let b = 0; while (b < Math.min(4, L.length - h) && (repete(L[L.length - 1 - b], i) || !L[L.length - 1 - b].trim())) b += 1;
    retire += L.slice(0, h).filter((l) => l.trim()).length + L.slice(L.length - b).filter((l) => l.trim()).length;
    return `— page ${i + 1} —\n${L.slice(h, L.length - b).join('\n').trim()}`;
  });
  return { texte: out.join('\n'), pages: P.length, retire };
}

/* ---------- tableurs : une tâche par ligne ---------- */
// feuilles = [{ nom, lignes: [[valeurs]] (lignes de la feuille, cellules vides ''), fusions: [{ s: { r, c }, e: { r, c } }] }]
const ND_ENTETE_MOTS = /fr[ée]quence|produit|mat[ée]riel|action|local|[ée]quipement|objectif|consigne|mode op|temps|contr[ôo]le|responsable|concentration/i;
function nettoyageFeuillesTexte(feuilles) {
  const txt = (v) => String(v == null ? '' : v).replace(/\r/g, '').replace(/\s*\n\s*/g, ' / ').replace(/\s+/g, ' ').trim();
  const vide = (v) => !v || /^[-/–—]$/.test(v);
  let taches = 0;
  const blocs = (Array.isArray(feuilles) ? feuilles : []).map((f) => {
    const G = (Array.isArray(f && f.lignes) ? f.lignes : []).map((L) => (Array.isArray(L) ? L.map(txt) : []));
    (Array.isArray(f && f.fusions) ? f.fusions : []).forEach((m) => { // cellules fusionnées : la valeur reportée dans toute la plage
      if (!m || !m.s || !m.e) return; const v = (G[m.s.r] || [])[m.s.c]; if (!v) return;
      for (let r = m.s.r; r <= Math.min(m.e.r, G.length - 1); r += 1) for (let c = m.s.c; c <= m.e.c; c += 1) { if (!G[r]) continue; if (!G[r][c]) G[r][c] = v; }
    });
    const nb = (L) => uniq(L.filter((v) => !vide(v))).length; // valeurs distinctes (une cellule fusionnée sur la largeur compte une fois)
    // en-tête : parmi les 15 premières lignes, celle qui a le plus de titres de colonne reconnus (cellules courtes), puis le plus de
    // valeurs distinctes — une ligne de titre fusionnée (« Liste des produits… », « Plan d'hygiène… ») n'est jamais prise pour l'en-tête
    const score = (L) => uniq(L.filter((v) => !vide(v) && v.length <= 60 && ND_ENTETE_MOTS.test(v))).length;
    let h = -1; let best = [0, 0];
    G.slice(0, 15).forEach((L, i) => { const s = [score(L), nb(L)]; if (s[1] >= 3 && s[0] >= 1 && (s[0] > best[0] || (s[0] === best[0] && s[1] > best[1]))) { h = i; best = s; } });
    const titres = (h > 0 ? G.slice(0, h) : []).map((L) => uniq(L.filter((v) => !vide(v))).join(' · ')).filter(Boolean);
    if (h < 0) { const lignes = G.map((L) => uniq(L.filter((v) => !vide(v))).join(' | ')).filter(Boolean); taches += lignes.length; return `Feuille « ${f.nom || '—'} »\n${lignes.join('\n')}`; }
    let tete = G[h].slice(); let debut = h + 1;
    // en-tête sur deux lignes (cellules fusionnées en hauteur : « Matériel / Local » au-dessus de « M » et « L ») : « haut › bas »
    const haut = h > 0 ? G[h - 1] : null;
    if (haut && tete.filter((v, c) => !vide(v) && haut[c] === v).length >= 2 && score(haut) >= 1) {
      tete = tete.map((v, c) => (!vide(haut[c]) && !vide(v) && haut[c] !== v ? `${haut[c]} › ${v}` : (vide(v) ? haut[c] : v)));
      titres.pop();
    }
    const doublons = tete.some((v, c) => v && v === tete[c + 1]); const sous = G[h + 1] || [];
    if (doublons && nb(sous) >= 2 && sous.every((v) => !v || v.length <= 30)) { tete = tete.map((v, c) => (sous[c] && sous[c] !== v ? (v ? `${v} › ${sous[c]}` : sous[c]) : v)); debut = h + 2; }
    const lignes = [];
    for (let r = debut; r < G.length; r += 1) {
      const L = G[r] || []; if (nb(L) < 2) { if (nb(L) === 1) lignes.push(`[${L.find((v) => !vide(v))}]`); continue; } // ligne de section (« Cuverie », « Vendangeoir »…)
      const vus = new Set(); const champs = [];
      L.forEach((v, c) => { if (vide(v) || (c > 0 && L[c - 1] === v)) return; const t = tete[c] || `Colonne ${c + 1}`; const k = `${t}|${v}`; if (vus.has(k)) return; vus.add(k); champs.push(`${t} : ${v}`); }); // valeur d'une cellule fusionnée en largeur : une fois
      if (champs.length) { taches += 1; lignes.push(`• ${champs.join(' ; ')}`); }
    }
    return [`Feuille « ${f.nom || '—'} »`, ...titres.map((t) => `(${t})`), ...lignes].join('\n');
  });
  return { texte: blocs.join('\n\n'), feuilles: blocs.length, taches };
}

/* ---------- découpage en parties ---------- */
// documents = [{ nom, texte }] → [{ nom, k, n, texte }] : coupé aux repères de page et de feuille, parties ≤ max caractères
function iaNettoyageParties(documents, max) {
  const M = Math.max(2000, Number(max) || IA_ND_PARTIE_MAX); const out = [];
  (Array.isArray(documents) ? documents : []).filter((d) => d && String(d.texte || '').trim()).forEach((d) => {
    const blocs = String(d.texte).split(/\n(?=— page \d+ —|Feuille « )/); const P = []; let cur = '';
    const pousser = (b) => { if (cur && cur.length + b.length + 1 > M) { P.push(cur); cur = ''; } cur = cur ? `${cur}\n${b}` : b; };
    blocs.forEach((b) => {
      if (b.length <= M) { pousser(b); return; }
      let c2 = ''; b.split('\n').forEach((l) => { const l2 = l.length > M ? l.slice(0, M) : l; if (c2 && c2.length + l2.length + 1 > M) { pousser(c2); c2 = ''; } c2 = c2 ? `${c2}\n${l2}` : l2; }); if (c2) pousser(c2);
    });
    if (cur) P.push(cur);
    P.forEach((t, i) => out.push({ nom: String(d.nom || 'document').slice(0, 120), k: i + 1, n: P.length, texte: t }));
  });
  return out;
}

/* ---------- réunion des réponses des parties ---------- */
const iaNdCodeDe = (v) => { const m = /^([NLRA])(\d{1,3})$/i.exec(String(v == null ? '' : v).trim()); return m ? { t: m[1].toUpperCase(), n: Number(m[2]) } : null; };
// valeurs = [réponse de chaque partie (objet lu, ou null pour une partie en échec)] → une seule réponse au format de IA_NETTOYAGE_DOCS_SCHEMA
function iaNettoyagePartiesReunir(valeurs) {
  const V = { lignes: [], produits: [], locaux: [], regles: [], actions: [], remarques: [], presentation: null, taches: 0 };
  const cpt = { N: 0, L: 0, R: 0, A: 0 }; const parNom = { N: {}, L: {}, R: {}, A: {} };
  const ajouter = (t, nom, obj, champ) => { const k = plier(String(nom || '')).replace(/\s+/g, ' ').trim(); if (k && parNom[t][k]) return parNom[t][k]; cpt[t] += 1; const code = `${t}${cpt[t]}`; if (k) parNom[t][k] = code; V[champ].push({ ...obj, code }); return code; };
  (Array.isArray(valeurs) ? valeurs : []).forEach((v, j) => {
    if (!v || typeof v !== 'object') return; const map = {};
    const ren = (c) => { const x = iaNdCodeDe(c); return x ? map[`${x.t}${x.n}`] || '' : null; };
    (v.produits || []).forEach((p) => { const x = iaNdCodeDe(p && p.code); if (x) map[`N${x.n}`] = ajouter('N', p.nom, p, 'produits'); });
    (v.locaux || []).forEach((l) => { const x = iaNdCodeDe(l && l.code); if (x) map[`L${x.n}`] = ajouter('L', l.label, l, 'locaux'); });
    (v.regles || []).forEach((r) => { const x = iaNdCodeDe(r && r.code); if (x) map[`R${x.n}`] = ajouter('R', r.nom, r, 'regles'); });
    (v.actions || []).forEach((a) => { const x = iaNdCodeDe(a && a.code); if (x) map[`A${x.n}`] = ajouter('A', a.label, a, 'actions'); });
    const code = (c) => { const r = ren(c); return r === null ? c : r; }; // un code inconnu de la partie devient vide (lu comme « rien »)
    (v.lignes || []).forEach((x) => {
      if (!x || typeof x !== 'object') return;
      const cible = x.cible && typeof x.cible === 'object' ? { ...x.cible, ...(Array.isArray(x.cible.locaux) ? { locaux: x.cible.locaux.map(code).filter(Boolean) } : {}) } : x.cible;
      const produits = Array.isArray(x.produits) ? x.produits.map((p) => (p && typeof p === 'object' ? { ...p, ...(p.produit ? { produit: code(p.produit) } : {}), ...(iaNdCodeDe(p.nom) ? { nom: code(p.nom) } : {}), ...(Array.isArray(p.choix) ? { choix: p.choix.map(code).filter(Boolean) } : {}) } : p)) : x.produits;
      const quand = Array.isArray(x.quand) ? x.quand.map((q) => (q && iaNdCodeDe(q.type) && iaNdCodeDe(q.type).t === 'R' ? { ...q, type: code(q.type) } : q)) : x.quand;
      V.lignes.push({ ...x, cible, produits, quand, action: iaNdCodeDe(x.action) && iaNdCodeDe(x.action).t === 'A' ? code(x.action) : x.action, partie: j + 1 });
    });
    (v.remarques || []).forEach((r) => { if (r) V.remarques.push(valeurs.length > 1 ? `Partie ${j + 1} : ${r}` : r); });
    if (Number.isFinite(Number(v.taches))) V.taches += Math.max(0, Math.round(Number(v.taches)));
    const p = v.presentation; if (p && typeof p === 'object') {
      const P = V.presentation || (V.presentation = { entete: null, historique: [], introduction: null, sections: [] });
      if (!P.entete && p.entete && Object.values(p.entete).some(Boolean)) P.entete = p.entete;
      (p.historique || []).forEach((h) => { if (h && !P.historique.some((y) => String(y.version) === String(h.version) && String(y.date) === String(h.date))) P.historique.push(h); });
      if (p.introduction && (p.introduction.lignes || []).length) { if (!P.introduction) P.introduction = { titre: p.introduction.titre || '', lignes: [] }; p.introduction.lignes.forEach((l) => { if (l && !P.introduction.lignes.some((y) => plier(y.intitule || '') === plier(l.intitule || '') && plier(y.texte || '') === plier(l.texte || ''))) P.introduction.lignes.push(l); }); }
      (p.sections || []).forEach((t) => { if (t && !P.sections.includes(t)) P.sections.push(t); });
    }
  });
  return V;
}

/* ---------- ligne du document ↔ ligne du plan : compléter (choix validé) ---------- */
const IA_ND_MOTS_VIDES = new Set(['de', 'des', 'du', 'la', 'le', 'les', 'et', 'a', 'au', 'aux', 'en', 'd', 'l', 'pour', 'sur', 'avec', 'par', 'apres', 'avant', 'chaque', 'nettoyage', 'rincage', 'desinfection', 'detartrage', 'intensif', 'courant']);
const iaNdMots = (t) => new Set(plier(String(t || '')).toLowerCase().split(/[^a-z0-9]+/).filter((m) => m.length > 2 && !IA_ND_MOTS_VIDES.has(m)));
function iaNdProche(a, b) { const A = iaNdMots(a); const B = iaNdMots(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach((m) => { if (B.has(m)) n += 1; }); return n / Math.min(A.size, B.size); }
// ligne active du plan qui fait la même chose : même action, même type de cible, une cible commune, et (libellé proche ou même moment)
function iaNettoyageCorrespondance(db, spec) {
  if (!spec || !spec.cible) return null;
  const cles = (c) => new Set(hygCibles(db, c).map((x) => `${x.type}:${x.id}`));
  const cibleReelle = { ...spec.cible, ...(Array.isArray(spec.cible.ids) ? { ids: spec.cible.ids.filter((x) => !String(x).startsWith('@')) } : {}) };
  if (Array.isArray(spec.cible.ids) && spec.cible.ids.length && !cibleReelle.ids.length) return null; // ne vise que des locaux à créer : aucune ligne commune (une liste vide voudrait dire « tous »)
  const A = cles(cibleReelle); if (!A.size) return null;
  const qk = (f) => (f.type === 'perso' ? `perso:${f.regleId}` : f.type);
  const QA = new Set((Array.isArray(spec.frequences) ? spec.frequences.map(hygFreqNorm).filter(Boolean) : []).map(qk));
  let best = null; let score = 0;
  planNettoyage(db).forEach((x) => {
    if (!x || x.actif === false || x.actionId !== spec.actionId || !x.cible || x.cible.type !== spec.cible.type) return;
    if (![...cles(x.cible)].some((k) => A.has(k))) return;
    const lib = iaNdProche(x.libelle, spec.libelle); const mo = hygFrequences(x).some((f) => QA.has(qk(f)));
    const s = lib + (mo ? 0.6 : 0); if ((lib >= 0.5 || (mo && (spec.cible.type !== 'equipements' || lib >= 0.34))) && s > score) { best = x; score = s; } // équipements d'une même catégorie : le libellé départage (intérieur / extérieur)
  });
  return best;
}
const IA_ND_CHAMPS = [['frequences', 'Fréquences'], ['produits', 'Produits'], ['contact', 'Temps de contact'], ['temperature', 'Température'], ['mode', 'Mode opératoire'], ['controles', 'Contrôles'], ['attendu', 'Résultat attendu'], ['epi', 'Protections (EPI)'], ['enregistrement', 'Enregistrement'], ['responsable', 'Responsable'], ['dangers', 'Dangers maîtrisés'], ['encadres', 'Encadrés'], ['zone', 'Zone'], ['siteId', 'Site']];
// fréquences du document absentes de la ligne (même type, même règle, même précision)
const iaNdFreqCle = (f) => `${f.type}|${f.regleId || ''}|${plier(f.precision || f.texte || '')}`;
function iaNdFreqsNouvelles(avant, F) { const K = new Set((avant || []).map(hygFreqNorm).filter(Boolean).map(iaNdFreqCle)); return (Array.isArray(F) ? F : []).map(hygFreqNorm).filter(Boolean).filter((f) => !K.has(iaNdFreqCle(f))); }
// champs qui changeraient : [{ cle, libelle, avant, apres }] (texte), seulement quand la ligne du document dit quelque chose
function iaNettoyageComplementChamps(db, x, spec, nomP) {
  const T = {
    frequences: (e) => hygFrequencesTexte(e, db), produits: (e) => (e === spec && nomP ? nomP(spec) : hygLigneProduitsTexte(db, e)), mode: (e) => hygLigneMode(e), controles: (e) => hygControlesTexte(e), dangers: (e) => hygDangersTexte(e),
    encadres: (e) => (Array.isArray(e.encadres) ? e.encadres.map((y) => y && y.texte).filter(Boolean).join(' · ') : ''), zone: (e) => (e.zone ? hygLib(HYG_ZONES, e.zone) : ''),
    siteId: (e) => (e.siteId ? ((db.sites || []).find((s) => s && s.id === e.siteId) || {}).nom || e.siteId : ''),
  };
  const val = (k, e) => String((T[k] ? T[k](e) : e[k]) || '').trim();
  // fréquences : réunies (le document en ajoute) — rien à proposer quand elles sont déjà toutes dans la ligne
  const FX = hygFrequences(x); const FN = iaNdFreqsNouvelles(FX, spec.frequences);
  const apresF = FN.length ? hygFrequencesTexte(hygFrequencesEcrire({}, [...FX, ...FN], db), db) : ''; // empreinte posée : sinon relues depuis « quand »
  // 0.83.0-alpha.1 : dangers réunis (le document en ajoute) — seulement ceux qu'il cite
  const DX = hygLigneDangers(x); const DN = uniq((Array.isArray(spec.dangers) ? spec.dangers : []).filter((d) => d && !DX.includes(d)));
  const apresD = DN.length ? [...DX, ...DN].map(hygDangerCourt).join(' · ') : '';
  return IA_ND_CHAMPS.map(([cle, libelle]) => ({ cle, libelle, avant: val(cle, x), apres: cle === 'frequences' ? apresF : cle === 'dangers' ? apresD : val(cle, spec) }))
    .filter((c) => c.apres && plier(c.apres) !== plier(c.avant) && !(c.cle === 'zone' && spec.zone === 'autre'));
}

/* ---------- bilan de la lecture ---------- */
function iaNettoyageBilan(prop) {
  const L = (prop && prop.lignes) || [];
  return { parties: (prop && prop.parties) || 1, partiesKo: (prop && prop.partiesKo) || [], taches: (prop && prop.taches) || 0, lignes: L.length,
    nouvelles: L.filter((x) => x.ok && !x.complete && !x.identique).length, completer: L.filter((x) => x.ok && x.complete).length, identiques: L.filter((x) => x.identique).length,
    refusees: L.filter((x) => !x.ok).length, produits: ((prop && prop.produits) || []).filter((p) => p.ok).length, locaux: ((prop && prop.locaux) || []).filter((l) => l.ok).length,
    actions: ((prop && prop.actions) || []).filter((a) => a.ok).length, ecartes: (prop && prop.ecartes) || 0 };
}
