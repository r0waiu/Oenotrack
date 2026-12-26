/* ============ COULEURS DES PRODUITS SUR LES IMPRESSIONS (0.168.0-alpha.1) ============
   Demande de l'exploitation du 23/12/2026 : « pour l'impression de fiches ajoute la possibilité de gérer les couleurs de fond des produits en
   fonction d'un paramètre ». Choix validés : nature, lieu d'emploi, danger, revendication, contact alimentaire (classe NSF pour la maintenance)
   ou couleur propre au produit ; sur les listes, les fiches de sécurité et le plan de nettoyage ; fond clair ou seulement un bandeau ;
   couleurs proposées, modifiables, communes à toutes les impressions et à toute l'équipe, avec une légende imprimée.
   Données : settings.couleursProduits = { nature | natureMaint | lieux | mention | rev | contact | classe: { <valeur>: '#rrggbb' }, par, le }
   (seulement ce qui diffère des couleurs proposées) ; produitsHygiene[] et produitsMaintenance[].couleurFond ('' ou '#rrggbb') ;
   réglage de chaque impression : couleur { param, rev, etendue: fond | bandeau, legende } dans listesProduits[] et planNettoyageImpression.
   0.202.0-alpha.1 — deux critères indépendants (demande de l'exploitation : « mettre indépendamment des choix de couleur pour le fond des cases
   et le bandeau sous le nom ») : le réglage garde sa forme { param, rev, etendue, legende } = réglage principal, lu par toutes les versions
   (le fond s'il a un critère, sinon le bandeau), et reçoit bandeau { param, rev } seulement quand le fond ET le bandeau ont chacun le leur.
   Une version antérieure ne réécrit que le réglage principal : le second critère est aussi gardé à côté du réglage (couleurBandeau
   { param, rev, de } ; « de » = critère du fond avec lequel il va), relu tant que le fond n'a pas changé. */
const CP_PARAMS = [
  { id: '', label: 'Aucune couleur' }, { id: 'nature', label: 'Nature du produit' }, { id: 'lieux', label: 'Lieu d’emploi', dom: 'hygiene' }, { id: 'mention', label: 'Danger' }, { id: 'rev', label: 'Revendication' },
  { id: 'contact', label: 'Contact alimentaire' }, { id: 'classe', label: 'Classe alimentaire (NSF)', dom: 'maintenance' }, { id: 'propre', label: 'Couleur choisie par produit' },
];
const CP_ETENDUES = [{ id: 'fond', label: 'Fond clair' }, { id: 'bandeau', label: 'Bandeau sous le nom' }];
const CP_MAINT = (dom) => dom === 'maintenance';
const CP_INTR = (dom) => dom === 'intrants'; // 0.182.0-alpha.1 : intrants, « nature » = leur famille
const cpParams = (dom) => CP_PARAMS.filter((p) => !(CP_INTR(dom) && p.id === 'contact') && (!p.dom || p.dom === (CP_INTR(dom) ? 'intrants' : CP_MAINT(dom) ? 'maintenance' : 'hygiene')));
const cpDefaut = () => ({ param: '', rev: '', etendue: 'fond', legende: true });
// copie : second critère gardé à côté du réglage (version antérieure qui a réenregistré) ; ids : paramètres permis (plan de maintenance : « type » en plus)
function cpReglageNorm(dom, x, copie, ids) {
  const o = x && typeof x === 'object' ? x : {}; const d = cpDefaut(); const I = ids || cpParams(dom).map((p) => p.id);
  const c = { param: I.includes(o.param) ? o.param : d.param, rev: typeof o.rev === 'string' ? o.rev.slice(0, 80) : '', etendue: CP_ETENDUES.some((e) => e.id === o.etendue) ? o.etendue : d.etendue, legende: o.legende !== false };
  const b0 = o.bandeau !== undefined ? o.bandeau : cpCopieLue(c, copie);
  const b = b0 && typeof b0 === 'object' && b0.param && I.includes(b0.param) ? { param: b0.param, rev: typeof b0.rev === 'string' ? b0.rev.slice(0, 80) : '' } : null;
  if (!b || c.etendue !== 'fond') return c;
  // fond sans critère : le bandeau est le réglage principal
  return c.param ? { ...c, bandeau: b } : { ...c, param: b.param, rev: b.rev, etendue: 'bandeau' };
}
// ---------- 0.202.0-alpha.1 : deux critères, le fond des cases et le bandeau sous le nom ----------
const CP_ROLES = [{ id: 'fond', label: 'Fond des cases' }, { id: 'bandeau', label: 'Bandeau sous le nom' }];
const cpCritere = (s) => (s && typeof s === 'object' && s.param ? { param: s.param, rev: typeof s.rev === 'string' ? s.rev : '' } : null);
// les deux critères d'un réglage : { fond: { param, rev } | null, bandeau: { param, rev } | null }
function cpCriteres(c) {
  const p = cpCritere(c); if (!p) return { fond: null, bandeau: null };
  return c.etendue === 'bandeau' ? { fond: null, bandeau: p } : { fond: p, bandeau: cpCritere(c.bandeau) };
}
// réglage écrit à partir des deux critères (K = { fond, bandeau }) ; le reste du réglage (légende) est gardé
function cpReglageDe(c, K) {
  const f = cpCritere(K && K.fond); const b = cpCritere(K && K.bandeau); const base = { legende: !c || c.legende !== false };
  if (f) return { param: f.param, rev: f.rev, etendue: 'fond', ...base, ...(b ? { bandeau: b } : {}) };
  return b ? { param: b.param, rev: b.rev, etendue: 'bandeau', ...base } : { param: '', rev: '', etendue: 'fond', ...base };
}
// critère du fond avec lequel va le second critère ; copie à garder à côté du réglage, et sa lecture
const cpSig = (c) => `${c.param}|${c.param === 'rev' ? c.rev || '' : ''}`;
const CP_COPIE = 'couleurBandeau';
const cpCopie = (c) => (c && c.etendue === 'fond' && c.param && cpCritere(c.bandeau) ? { param: c.bandeau.param, rev: c.bandeau.rev || '', de: cpSig(c) } : null);
const cpCopieLue = (c, k) => (k && typeof k === 'object' && c.etendue === 'fond' && c.param && k.de === cpSig(c) ? k : null);
// champ à écrire à côté du réglage enregistré : la copie, ou null pour effacer celle d'avant ; rien quand il n'y en a jamais eu
const cpCopieChamp = (c, avant, cle) => { const k = cpCopie(c); const n = cle || CP_COPIE; return k || (avant && avant[n] != null) ? { [n]: k } : {}; };
// revendication retenue : celle du réglage, sinon la première revendication bio de l'exploitation, sinon la plus exigeante (dernière de la liste)
const cpRev = (db, c) => { const Q = hygQualifsExploitation(db); if (Q.includes(c && c.rev)) return c.rev; const bio = ((db && db.lists && db.lists.qualifs) || []).find((q) => q && Q.includes(q.id) && qualifEstBio(q)); return bio ? bio.id : Q[Q.length - 1] || ''; };

// ---------- couleurs proposées ----------
const CP_PROPOSEES = {
  nature: { eau: '#7CC4DE', alcalin: '#2F5FB3', alcalin_chlore: '#1E9A86', acide: '#D64541', desinfectant: '#8454B3', neutre: '#3E8E4E', soufre: '#D9B21F', sols: '#7A5A3A', vitres: '#A9C23A', sanitaires: '#C2589B', degraissant: '#E07B2C', depoussierant: '#A88B2D', mains: '#6EB08A', consommables: '#8A9199', autre: '#5F7A8A' },
  natureMaint: { graisse: '#D9B21F', huile: '#C07A2C', hydraulique: '#8A5A2B', degrippant: '#E07B2C', joint: '#5F7A8A', etancheite: '#2F6FB3', solvant: '#D64541', caloporteur: '#1E9AA0', revetement: '#8454B3', colle: '#3E8E4E', encre: '#3F4A8A', encre_solvant: '#B3372F', ruban: '#C2589B', film: '#7CC4DE', consommable: '#8A9199', autre: '#77808A' },
  mention: { danger: '#D64541', attention: '#E8A13A', '-': '#4E9A51' }, rev: { partout: '#4E9A51', horsChai: '#E8A13A', interdit: '#D64541', '-': '#9AA0A6' }, contact: { oui: '#4E9A51', non: '#D64541', '-': '#9AA0A6' },
  classe: { h1: '#4E9A51', '3h': '#1E9AA0', ht1: '#2F6FB3', direct: '#8FB43A', h2: '#E8A13A', aucune: '#D64541', '-': '#9AA0A6' }, lieux: { '*': '#BCC2C7' },
};
// groupe de couleurs d'un paramètre : la nature a le sien dans chaque catalogue, les autres sont communs aux deux
const cpCle = (dom, param) => (param === 'nature' && CP_INTR(dom) ? 'natureIntrant' : param === 'nature' && CP_MAINT(dom) ? 'natureMaint' : param);
// valeurs possibles d'un paramètre : [identifiant, libellé]
function cpValeurs(dom, param) {
  if (param === 'nature') return lpNatures(dom).map((x) => [x[0], x[1]]);
  if (param === 'lieux') return [['*', 'Tous les lieux'], ...HYG_ZONES.map((x) => [x[0], x[1]])];
  if (param === 'mention') return [...HYG_MENTIONS.map((x) => [x[0], x[1]]), ['-', 'Sans mention d’avertissement']];
  if (param === 'rev') return [...HYG_REV_STATUTS.map((x) => [x[0], x[1]]), ['-', 'Non renseigné']];
  if (param === 'contact') return [['oui', 'Apte au contact alimentaire'], ...(CP_MAINT(dom) ? [['non', 'Non apte au contact alimentaire']] : []), ['-', 'Contact alimentaire non renseigné']];
  if (param === 'classe') return [...PMAINT_CLASSES.map((x) => [x[0], x[1]]), ['-', 'Classe alimentaire non précisée']];
  return [];
}
function cpProposee(db, dom, param, id) {
  // lieu : même couleur que sur le plan des bâtiments
  if (param === 'lieux' && id !== '*') { const i = hygListeItems(db, 'hygZones').findIndex((z) => z.id === id); return i >= 0 ? planLieuCouleurRang(i).toLowerCase() : ''; }
  const P = CP_PROPOSEES[cpCle(dom, param)] || {}; if (P[id]) return P[id].toLowerCase();
  const i = cpValeurs(dom, param).findIndex((x) => x[0] === id); return i >= 0 ? PLAN_LIEUX_COULEURS[i % PLAN_LIEUX_COULEURS.length].toLowerCase() : '';
}
const cpReglages = (db) => { const x = db && db.settings && db.settings.couleursProduits; return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };
const cpCouleur = (db, dom, param, id) => { const M = cpReglages(db)[cpCle(dom, param)]; return (M && typeof M === 'object' && impHex(M[id])) || cpProposee(db, dom, param, id); };
const cpModifiee = (db, dom, param, id) => cpCouleur(db, dom, param, id) !== cpProposee(db, dom, param, id);
// couleur changée pour toute l'équipe ; vide ou égale à la proposition = retour à la couleur proposée
function cpCouleurSet(db, dom, param, id, hex, uid, maintenant) {
  if (!cpValeurs(dom, param).some((x) => x[0] === id)) return fail('Valeur inconnue.');
  const h = impHex(hex); if (hex && !h) return fail('Couleur invalide.');
  if (!db.settings) db.settings = {}; const x = { ...cpReglages(db) }; const k = cpCle(dom, param); const M = { ...(x[k] && typeof x[k] === 'object' ? x[k] : {}) };
  if (!h || h === cpProposee(db, dom, param, id)) delete M[id]; else M[id] = h;
  if (Object.keys(M).length) x[k] = M; else delete x[k];
  db.settings.couleursProduits = { ...x, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
function cpCouleursOrigine(db, dom, param, uid, maintenant) {
  const x = { ...cpReglages(db) }; delete x[cpCle(dom, param)]; if (!db.settings) db.settings = {};
  db.settings.couleursProduits = { ...x, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
const cpPeutRegler = (db, uid) => ['hygiene', 'equipements', 'intrants', 'params'].some((m) => niveauModule(db, uid, m) === 'ecriture');

// ---------- couleur propre à un produit : choisie sur sa fiche, sinon reconnue dans « Couleur du produit » ----------
const CP_MOTS = [[/\bbleu\s*(clair|ciel)|\bcyan\b/, '#7cc4de'], [/\bbleu/, '#2f6fb3'], [/\brouge/, '#d64541'], [/\bvert/, '#3e8e4e'], [/\bjaune/, '#e5c01f'], [/\borange?/, '#e07b2c'], [/\brose\b/, '#e08bb0'], [/\bviolet|\bmauve/, '#8454b3'], [/\bambr|\bbrun|\bmarron/, '#8a5a2b'], [/\bgris/, '#8a9199'], [/\bnoir/, '#3a3a3a']];
const cpCouleurMot = (texte) => { const t = plier(String(texte || '')); const x = CP_MOTS.find((m) => m[0].test(t)); return x ? x[1] : ''; };
const cpPropre = (p) => (p ? impHex(p.couleurFond) || cpCouleurMot(p.couleur) : '');
function cpProduitCouleurSet(db, dom, id, hex) {
  const p = lpProduit(db, dom, id); if (!p) return fail('Produit introuvable.'); const h = impHex(hex); if (hex && !h) return fail('Couleur invalide.');
  p.couleurFond = h; return okr();
}

// ---------- couleurs d'un produit : [{ id, label, couleur }] (plusieurs pour un produit de plusieurs lieux) ----------
function cpIds(db, dom, p, c) {
  const m = CP_MAINT(dom);
  if (c.param === 'nature') { const n = lpNature(dom, p); return n ? [n] : []; }
  if (c.param === 'lieux') { const L = hygProduitLieux(p); return L.length ? L : ['*']; }
  if (c.param === 'mention') return [p.mention || '-'];
  if (c.param === 'rev') { const q = cpRev(db, c); return q ? [lpRevStatut(db, dom, p, q) || '-'] : []; }
  if (c.param === 'contact') { const v = m ? ON_VAL(p.contactAlimentaire) : p.contactAlimentaire ? 'oui' : ''; return [v || '-']; }
  if (c.param === 'classe') return [maintClasse(p) || '-'];
  return [];
}
const cpLibelle = (dom, param, id) => (cpValeurs(dom, param).find((x) => x[0] === id) || [id, ''])[1];
// groupe : dans une liste rangée par lieu, le produit prend la couleur du lieu sous lequel il figure
function cpDe(db, dom, p, c, groupe) {
  if (!p || !c || !c.param) return [];
  if (c.param === 'propre') { const h = cpPropre(p); return h ? [{ id: h, label: '', couleur: h }] : []; }
  const I = cpIds(db, dom, p, c); const L = c.param === 'lieux' && groupe && I.includes(groupe) ? [groupe] : I;
  return L.map((id) => ({ id, label: cpLibelle(dom, c.param, id), couleur: cpCouleur(db, dom, c.param, id) })).filter((x) => x.couleur);
}
// fond clair : assez clair pour que tous les textes de la fiche, les mentions rouges et orange comprises, restent lisibles
const CP_ENCRES = ['#1e242b', '#5b636d', '#b3261e', '#8a5200'];
const CP_FONDS = {};
function cpFond(hex) {
  const h = impHex(hex); if (!h) return ''; if (CP_FONDS[h]) return CP_FONDS[h];
  let k = 0.3; let f = impMele(h, '#ffffff', k); while (k > 0.05 && CP_ENCRES.some((e) => impContraste(e, f) < 4.5)) { k -= 0.02; f = impMele(h, '#ffffff', k); }
  CP_FONDS[h] = f; return f;
}
// teintes à imprimer : { fond: [couleurs du critère du fond], bandeau: [parts du bandeau] } ; sans critère propre, le bandeau montre les
// couleurs du fond quand il y en a plusieurs (produit de plusieurs lieux) — de(critère) → [{ id, label, couleur }]
function cpTeintesPar(c, de) { const K = cpCriteres(c); const F = K.fond ? de(K.fond) : []; return { fond: F, bandeau: K.bandeau ? de(K.bandeau) : F.length > 1 ? F : [], deux: !!(K.fond && K.bandeau) }; }
const cpTeintes = (db, dom, p, c, groupe) => cpTeintesPar(c, (k) => cpDe(db, dom, p, k, groupe));
// le bandeau se voit-il sur ce fond ? sinon il reçoit un filet plus foncé (couleurs proches, ou bandeau très pâle)
const CP_FILET_SEUIL = 1.6;
const cpFilet = (couleur, fond) => { const h = impHex(couleur); if (!h) return ''; return impContraste(h, cpFond(fond) || '#ffffff') < CP_FILET_SEUIL ? impMele(h, '#000000', 0.5) : ''; };
// légendes à imprimer, une par critère employé : [{ titre, rev, valeurs, param, role: fond | bandeau | tout }] ; fond et bandeau du même critère : une seule
function cpLegendesPar(db, c, T, leg) {
  const K = cpCriteres(c); const cle = (k) => `${k.param}|${k.param === 'rev' ? cpRev(db, k) : ''}`; const meme = !!(K.fond && K.bandeau && cle(K.fond) === cle(K.bandeau));
  const lf = K.fond ? leg((T || []).map((t) => t.fond), K.fond) : null; const lb = K.bandeau && !meme ? leg((T || []).map((t) => t.bandeau), K.bandeau) : null;
  return [lf ? { ...lf, role: meme ? 'tout' : 'fond' } : null, lb ? { ...lb, role: 'bandeau' } : null].filter(Boolean);
}
const cpLegendes = (db, dom, T, c) => cpLegendesPar(db, c, T, (listes, k) => cpLegende(db, dom, listes, k));
// légende : seulement les couleurs employées, dans l'ordre du paramètre ; une couleur choisie par produit n'a pas de sens commun
function cpLegende(db, dom, listes, c) {
  if (!c || !c.param || c.param === 'propre') return null;
  const vus = new Set(listes.flat().map((x) => x.id)); const V = cpValeurs(dom, c.param).filter((x) => vus.has(x[0])).map(([id, label]) => ({ id, label, couleur: cpCouleur(db, dom, c.param, id) }));
  if (!V.length) return null; const q = c.param === 'rev' ? cpRev(db, c) : '';
  return { titre: (CP_PARAMS.find((p) => p.id === c.param) || {}).label || '', rev: q ? qLabel(q) : '', valeurs: V, param: c.param };
}

// ---------- plan de nettoyage : couleurs des produits d'une ligne (produits au choix compris ; sans produit nommé, sa nature) ----------
function cpPlanRefs(db, P) { return (P || []).filter(Boolean).flatMap((p) => { const I = [p.produitId, ...(p.choix || [])].filter(Boolean); return I.length ? I.map((id) => hygDef(db, id)).filter(Boolean) : p.type ? [{ type: p.type, sansFiche: true }] : []; }); }
function cpPlanDe(db, P, c) {
  if (!c || !c.param) return []; const vus = new Set();
  return cpPlanRefs(db, P).filter((p) => !p.sansFiche || c.param === 'nature').flatMap((p) => cpDe(db, 'hygiene', p, c)).filter((x) => !vus.has(x.id) && vus.add(x.id));
}
const cpPlanTeintes = (db, P, c) => cpTeintesPar(c, (k) => cpPlanDe(db, P, k));
// produits nommés dans les lignes actives du plan (réglage des couleurs), et natures citées sans produit
function planImpProduitsDuPlan(db) {
  const vus = new Set(); return cpPlanRefs(db, planNettoyage(db).filter((e) => e.actif !== false).flatMap((e) => hygLigneProduits(e))).filter((p) => { const k = p.id || `~${p.type}`; return !vus.has(k) && vus.add(k); });
}
