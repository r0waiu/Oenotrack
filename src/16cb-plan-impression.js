/* ============ IMPRESSION DU PLAN DE NETTOYAGE — modèle réglable (0.69.0-alpha.1, choix validé « Modèle réglable + IA ») ============
   db.planNettoyageImpression = { forme, rubriques [ids dans l'ordre], groupe: 'zone' | 'site' | 'type' | 'aucun', logo (bool),
     entete { code, version, application (date), redacteur, approbateur }, historique [{ version, date, objet }],
     modeleDocId (document de référence joint : db.docs, cible { type: 'planImpression' }), ia (trace), par, le }
   Réglage commun de la base (droits : Hygiène), lu par l'impression du plan ; une version antérieure le garde sans le lire.
   Formes : tableau, fiches par zone, planification par déclencheur, tableau détaillé par étape, logigramme, frise ;
   0.77.0-alpha.1 : « fiches de nettoyage (PND) » — mise en forme des PND de l'exploitation (charte de l'application, pas leurs couleurs) :
   sections numérotées (titre réglable : sections { [clé du groupe]: titre }), une fiche par équipement ou local (lignes de même libellé
   réunies : objectif, responsable, fréquence et produits par action, mode opératoire, encadrés, contrôle et enregistrement), section
   d'introduction facultative (introduction { titre, lignes [{ intitule, texte }] }). */
const PLAN_IMP_RUBRIQUES = [
  ['libelle', 'Équipement ou local'], ['zone', 'Zone'], ['site', 'Site'], ['type', 'Type de cible'], ['equipements', 'Équipements visés'],
  ['action', 'Objectif'], ['frequence', 'Fréquence'], ['produits', 'Produit(s)'], ['concentration', 'Concentration'], ['temperature', 'Eau (température)'],
  ['contact', 'Temps de contact'], ['mode', 'Actions / consignes'], ['controle', 'Contrôle'], ['danger', 'Danger maîtrisé'], ['epi', 'Protections (EPI)'],
  ['enregistrement', 'Enregistrement'], ['responsable', 'Responsable'],
];
const PLAN_IMP_RUBRIQUES_DEFAUT = ['libelle', 'action', 'frequence', 'produits', 'mode', 'contact', 'controle', 'enregistrement', 'responsable'];
const PLAN_IMP_FORMES = [
  ['tableau', '▦ Tableau'], ['pnd', '🧾 Fiches de nettoyage (PND)'], ['fiches', '🗂 Fiches par zone'], ['declencheurs', '⏱ Planification par déclencheur'], ['etapes', '☰ Tableau détaillé par étape'],
  ['logigramme', '⇣ Logigramme'], ['frise', '⟶ Frise'],
];
const PLAN_IMP_GROUPES = [['zone', 'Par zone'], ['site', 'Par site'], ['type', 'Par type de cible'], ['aucun', 'Sans regroupement']];
const PLAN_IMP_CIBLES = { contenants: 'Contenants', equipements: 'Équipements', locaux: 'Locaux et matériel' };
const planImpRubriqueLabel = (id) => (PLAN_IMP_RUBRIQUES.find((r) => r[0] === id) || [id, id])[1];
function planImpressionReglage(db) {
  const x = (db && db.planNettoyageImpression && typeof db.planNettoyageImpression === 'object') ? db.planNettoyageImpression : {};
  const rub = Array.isArray(x.rubriques) ? x.rubriques.filter((r) => PLAN_IMP_RUBRIQUES.some((y) => y[0] === r)) : [];
  return { ...x, forme: PLAN_IMP_FORMES.some((f) => f[0] === x.forme) ? x.forme : 'tableau', rubriques: rub.length ? uniq(rub) : PLAN_IMP_RUBRIQUES_DEFAUT.slice(),
    groupe: PLAN_IMP_GROUPES.some((g) => g[0] === x.groupe) ? x.groupe : 'zone', logo: x.logo !== false, entete: { code: '', version: '', application: '', redacteur: '', approbateur: '', ...(x.entete || {}) }, historique: Array.isArray(x.historique) ? x.historique.filter(Boolean) : [],
    introduction: planImpIntroNorm(x.introduction), sections: planImpSectionsNorm(x.sections), couleur: cpReglageNorm('hygiene', x.couleur, x[CP_COPIE]) /* 0.168.0-alpha.1 ; 0.202.0-alpha.1 : second critère relu de sa copie */ };
}
function planImpressionSet(db, s, uid) {
  const T = (v, n) => String(v == null ? '' : v).trim().slice(0, n); const a = planImpressionReglage(db); const e = (s && s.entete) || {};
  if (s.forme !== undefined && !PLAN_IMP_FORMES.some((f) => f[0] === s.forme)) return fail('Forme d’impression inconnue.', { champ: 'forme' });
  if (s.groupe !== undefined && !PLAN_IMP_GROUPES.some((g) => g[0] === s.groupe)) return fail('Regroupement inconnu.', { champ: 'groupe' });
  const rub = s.rubriques !== undefined ? uniq((Array.isArray(s.rubriques) ? s.rubriques : []).filter((r) => PLAN_IMP_RUBRIQUES.some((y) => y[0] === r))) : a.rubriques;
  if (!rub.length) return fail('Gardez au moins une rubrique.', { champ: 'rubriques' });
  if (e.application && !isoOK(e.application)) return fail('Date d’application invalide.', { champ: 'application' });
  const hist = s.historique !== undefined ? (Array.isArray(s.historique) ? s.historique : []).filter((h) => h && (T(h.version, 20) || T(h.objet, 200))).map((h) => ({ version: T(h.version, 20), date: isoOK(h.date) ? h.date : '', objet: T(h.objet, 200) })).slice(0, 50) : a.historique;
  const x0 = (db.planNettoyageImpression && typeof db.planNettoyageImpression === 'object') ? db.planNettoyageImpression : {};
  db.planNettoyageImpression = { ...x0, forme: s.forme !== undefined ? s.forme : a.forme, rubriques: rub, groupe: s.groupe !== undefined ? s.groupe : a.groupe, logo: s.logo !== undefined ? !!s.logo : a.logo,
    entete: { code: T(e.code !== undefined ? e.code : a.entete.code, 40), version: T(e.version !== undefined ? e.version : a.entete.version, 20), application: e.application !== undefined ? e.application : a.entete.application, redacteur: T(e.redacteur !== undefined ? e.redacteur : a.entete.redacteur, 80), approbateur: T(e.approbateur !== undefined ? e.approbateur : a.entete.approbateur, 80) },
    historique: hist, introduction: s.introduction !== undefined ? planImpIntroNorm(s.introduction) : a.introduction, sections: s.sections !== undefined ? planImpSectionsNorm(s.sections) : a.sections,
    // 0.168.0-alpha.1 : couleur des produits
    // 0.202.0-alpha.1 : le second critère (bandeau) est aussi gardé à côté, pour une version antérieure qui réenregistre le modèle
    ...(s.couleur !== undefined ? { couleur: cpReglageNorm('hygiene', s.couleur), ...cpCopieChamp(cpReglageNorm('hygiene', s.couleur), x0) } : {}),
    ...(s.modeleDocId !== undefined ? { modeleDocId: s.modeleDocId || '' } : {}), ...(s.ia ? { ia: s.ia } : {}), par: uid || '', le: new Date().toISOString() };
  return okr();
}
// 0.77.0-alpha.1 : section d'introduction (tableau « intitulé | texte ») et titres des sections des fiches de nettoyage
const PLAN_IMP_INTRO_TITRE = 'Objet, organisation des nettoyages & sécurité chimique';
const PLAN_IMP_INTRO_MAX = 12;
function planImpIntroNorm(x) {
  const o = x && typeof x === 'object' ? x : {}; const T = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  return { titre: T(o.titre, 120), lignes: (Array.isArray(o.lignes) ? o.lignes : []).map((l) => ({ intitule: T(l && l.intitule, 80), texte: T(l && l.texte, 1500) })).filter((l) => l.intitule || l.texte).slice(0, PLAN_IMP_INTRO_MAX) };
}
function planImpSectionsNorm(x) {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; const out = {};
  Object.keys(o).filter((k) => k && !['__proto__', 'constructor', 'prototype'].includes(k)).slice(0, 60).forEach((k) => { const v = String(o[k] == null ? '' : o[k]).trim().slice(0, 120); if (v) out[String(k).slice(0, 60)] = v; });
  return out;
}
// valeurs d'une ligne du plan, rubrique par rubrique (textes)
function planImpLigne(db, e) {
  const C = hygCibles(db, e.cible); const conts = C.filter((c) => c.type === 'contenant').map((c) => (db.contenants || []).find((x) => x.id === c.id)).filter(Boolean);
  const sites = uniq(conts.map((c) => c.siteId).filter(Boolean)).map((id) => ((db.sites || []).find((s) => s.id === id) || {}).nom || id);
  // 0.81.0-alpha.1 : produits au choix (« A ou B »), plages de concentration, contrôles multiples, mode long, site de la ligne
  const PL = hygLigneProduits(e);
  const prods = PL.map((p) => { const nomP = (id) => hygLigneProduitNom(db, p, id); const n = p.produitId ? nomP(p.produitId) : hygLib(HYG_TYPES, p.type) || p.type || ''; const ch = (p.choix || []).map(nomP).filter(Boolean); return ch.length ? [n, ...ch].filter(Boolean).join(' ou ') : n; }).filter(Boolean);
  const concs = PL.filter((p) => hasNum(p.conc) || p.concUnite === 'pur').map((p) => (p.concUnite === 'pur' ? 'pur' : `${hygNb(p.conc)}${p.concMax != null ? ` à ${hygNb(p.concMax)}` : ''} ${p.concUnite || '%'}`)).filter(Boolean);
  const siteL = e.siteId ? ((db.sites || []).find((x) => x && x.id === e.siteId) || {}).nom || '' : '';
  const ctl = hygLigneControles(e).filter((c) => c !== 'aucun');
  return { libelle: e.libelle || '', zone: hygLib(HYG_ZONES, e.zone || 'autre'), site: siteL || sites.join(', '), type: PLAN_IMP_CIBLES[(e.cible || {}).type] || '', equipements: C.map((c) => c.nom).join(', '),
    action: lbl(db, 'actionsHygiene', e.actionId) || '', frequence: hygFrequencesTexte(e, db), /* 0.77.0-alpha.1 : fréquences structurées ; 0.81.0-alpha.1 : produits, concentration et température étaient retirés par un commentaire de fin de ligne */
    produits: prods.join(', '), concentration: concs.join(', '), temperature: e.temperature || '',
    contact: e.contact || '', mode: hygLigneMode(e), controle: ctl.length ? `${ctl.map((c) => hygLib(HYG_CONTROLES, c)).join(' + ')}${e.attendu ? ` (${e.attendu})` : ''}` : '', danger: hygDangersTexte(e, ', '), epi: e.epi || '',
    enregistrement: e.enregistrer === false ? '' : e.enregistrement || 'Journal d’hygiène', responsable: e.responsable || '' };
}
// groupes de lignes selon le réglage : [{ cle, titre, lignes }] (une ligne visant deux sites figure dans les deux)
function planImpGroupes(db, lignes, groupe) {
  if (groupe === 'aucun') return [{ cle: 'tout', titre: '', lignes }];
  if (groupe === 'type') return Object.keys(PLAN_IMP_CIBLES).map((t) => ({ cle: t, titre: PLAN_IMP_CIBLES[t], lignes: lignes.filter((e) => (e.cible || {}).type === t) })).filter((g) => g.lignes.length);
  if (groupe === 'site') {
    const G = new Map(); lignes.forEach((e) => { const s = planImpLigne(db, e).site; const L = s ? s.split(', ') : ['']; L.forEach((n) => { if (!G.has(n)) G.set(n, []); G.get(n).push(e); }); });
    return [...G.entries()].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || a[0].localeCompare(b[0])).map(([n, L]) => ({ cle: n || '-', titre: n || 'Sans site (équipements, locaux)', lignes: L }));
  }
  return HYG_ZONES.map(([z, zl]) => ({ cle: z, titre: zl, lignes: lignes.filter((e) => (e.zone || 'autre') === z) })).filter((g) => g.lignes.length);
}
// planification par déclencheur : moments du plan (vidange, avant remplissage, périodique…) → lignes
// 0.77.0-alpha.1 : par fréquence structurée, rangée sous sa typologie (typo, typoTitre)
function planImpDeclencheurs(db, lignes) {
  const rg = (t) => { const k = HYG_FREQ_TYPOS.findIndex((x) => x[0] === t); return k < 0 ? 99 : k; };
  return hygFreqGroupes(db).map((g, k) => ({ g, k })).sort((a, b) => rg(a.g.typo) - rg(b.g.typo) || a.k - b.k).map(({ g }) => g).map((g) => ({ cle: g.cle, typo: g.typo, typoTitre: hygLib(HYG_FREQ_TYPOS, g.typo), titre: g.titre, lignes: lignes.filter((e) => hygFrequences(e).some(g.test)) })).filter((g) => g.lignes.length); // 0.78.0-alpha.1 : une entrée par règle de l'exploitation
}
// tableau détaillé par étape : une ligne par action et par produit (étape sans produit : une ligne)
function planImpEtapes(db, lignes) {
  const out = []; lignes.forEach((e) => { const v = planImpLigne(db, e); const P = (e.produits || []).length ? e.produits : [null];
    P.forEach((p) => { const d = p && p.produitId ? hygDef(db, p.produitId) : null;
      out.push({ id: e.id, ref: p, etape: v.action, cible: v.libelle, frequence: v.frequence, produit: p ? (d ? d.nom : p.produitId ? hygLigneProduitNom(db, p, p.produitId) : hygLib(HYG_TYPES, p.type) || p.type || '') : '—', concentration: p && hasNum(p.conc) ? hygConcTxt(p.conc, p.concUnite) : '', temperature: v.temperature || (d && d.temperature) || '', contact: v.contact || (d && d.contact) || '', controle: v.controle, responsable: v.responsable }); }); });
  return out;
}

/* ---------- fiches de nettoyage (PND, 0.77.0-alpha.1) ---------- */
// produits d'une ligne : « Nom (0,2 %) / Nom 2 (2 %) — 15–20 min » (eau à la température indiquée)
function planImpProduitsTexte(db, e) {
  // 0.81.0-alpha.1 : produits au choix et plages ; 0.91.0-alpha.1 : un produit supprimé reste écrit (« produit supprimé » ou sa nature)
  const P = hygLigneProduits(e).map((p) => { const nomP = (id) => hygLigneProduitNom(db, p, id); const n0 = p.produitId ? nomP(p.produitId) : hygLib(HYG_TYPES, p.type) || p.type || ''; const ch = (p.choix || []).map(nomP).filter(Boolean); const n = ch.length ? [n0, ...ch].filter(Boolean).join(' ou ') : n0; const c = p.concUnite === 'pur' ? 'pur' : hasNum(p.conc) ? `${hygNb(p.conc)}${p.concMax != null ? ` à ${hygNb(p.concMax)}` : ''} ${p.concUnite || '%'}` : ''; return n ? (c ? `${n} (${c})` : n) : ''; }).filter(Boolean);
  const parts = [P.join(' / '), e.temperature ? `eau ${e.temperature}` : ''].filter(Boolean).join(', ');
  return parts ? (e.contact ? `${parts} — ${e.contact}` : parts) : (e.contact || '');
}
// → { intro: { titre, lignes } | null, sections: [{ cle, numero, titre, fiches: [{ cle, titre, objectifs, responsables, actions, controles, enregistrements, encadres, ids }] }] }
function planImpFiches(db, lignes, m) {
  const M = m || planImpressionReglage(db); const intro = M.introduction && M.introduction.lignes.length ? { titre: M.introduction.titre || PLAN_IMP_INTRO_TITRE, lignes: M.introduction.lignes } : null;
  let n = intro ? 1 : 0; const plie = (x) => (typeof plier === 'function' ? plier(x) : String(x).toLowerCase()).replace(/\s+/g, ' ').trim();
  const sections = planImpGroupes(db, lignes, M.groupe).map((g) => {
    const F = new Map();
    g.lignes.forEach((e) => {
      const k = plie(e.libelle || ''); if (!F.has(k)) F.set(k, { cle: `${g.cle}:${k}`, titre: e.libelle || '', lignes: [] }); F.get(k).lignes.push(e);
    });
    const fiches = [...F.values()].map((f) => {
      const V = f.lignes.map((e) => ({ e, v: planImpLigne(db, e) }));
      const u = (L) => uniq(L.map((x) => String(x || '').trim()).filter(Boolean));
      const enc = []; f.lignes.forEach((e) => (Array.isArray(e.encadres) ? e.encadres : []).forEach((x) => { if (x && x.texte && !enc.some((y) => y.texte === x.texte)) enc.push({ type: x.type, titre: planEncadreTitre(x), texte: x.texte }); }));
      return { cle: f.cle, titre: f.titre, ids: f.lignes.map((e) => e.id), objectifs: u(V.map((x) => x.v.action)), responsables: u(V.map((x) => x.v.responsable)),
        actions: V.map(({ e, v }) => ({ id: e.id, action: v.action, frequence: v.frequence, produits: planImpProduitsTexte(db, e), refs: hygLigneProduits(e), mode: hygLigneMode(e), epi: e.epi || '' })),
        controles: u(V.map((x) => x.v.controle)), enregistrements: u(V.map((x) => x.v.enregistrement)), encadres: enc };
    });
    n += 1; return { cle: g.cle, numero: n, titre: (M.sections || {})[g.cle] || g.titre || '', fiches };
  });
  return { intro, sections };
}
