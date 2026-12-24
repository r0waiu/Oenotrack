/* ============ PRODUITS DE MAINTENANCE AU NIVEAU DES PRODUITS D'HYGIÈNE (0.159.0-alpha.1)
   Demande de l'exploitation du 21/12/2026 : « intégrer les mêmes fonctionnalités que le plan d'hygiène et produit d'hygiène mais pour la
   maintenance et produit de maintenance », sans pousser l'analyse qualité.
   Champs ajoutés à db.produitsMaintenance[] (absents = non renseignés ; une version antérieure les garde) :
   nature, classeAlim, classeRef, forme, couleur, conditionnement, temperature, modeEmploi, revendications, horsChai (mêmes règles que les
   produits d'hygiène, 16cn), mention, pictos, phrasesH, epi, epiConditions, incompatibilites, secours, urgence, fdsDate, fdsVersion, ftDate.
   lists.equipements[].contactVin ('oui' | 'non' ; absent = proposé d'après la catégorie), maintenance[].produits[].peremption,
   mouvementsMaintenance[].peremption (entrée), maintenance[].ecarts = [{ produitId, type: contact | revendication | perime, equipementIds, qualifs? }]
   (écarts notés à l'enregistrement de l'intervention). Rien n'est jamais refusé. */
// 0.163.0-alpha.1 : natures des consommables de production (16qc)
const PMAINT_CONSO = [['colle', 'Colle d’étiquettes, de cartons'], ['encre', 'Encre de marquage'], ['encre_solvant', 'Solvant, nettoyant d’encre'], ['ruban', 'Ruban, adhésif'], ['film', 'Film, housse de palette'], ['consommable', 'Autre consommable de production']];
const PMAINT_NATURES = [['graisse', 'Graisse'], ['huile', 'Huile, lubrifiant'], ['hydraulique', 'Huile hydraulique, de compresseur'], ['degrippant', 'Dégrippant, aérosol technique'], ['joint', 'Joint, garniture, membrane'],
  ['etancheite', 'Colle, frein-filet, étanchéité'], ['solvant', 'Dégraissant, solvant technique'], ['caloporteur', 'Fluide caloporteur, frigorigène'], ['revetement', 'Peinture, résine, revêtement'], ...PMAINT_CONSO.map((x) => [...x]), ['autre', 'Autre']];
hygListeDeclarer({ key: 'maintNatures', titre: 'Natures de produits de maintenance', L: PMAINT_NATURES, groupe: 'maintenance', special: ['autre'] });
// classe alimentaire : [identifiant, libellé, apte au contact alimentaire]
const PMAINT_CLASSES = [['h1', 'NSF H1 — contact fortuit possible', 'oui'], ['3h', 'NSF 3H — contact direct (démoulage, anti-adhérent)', 'oui'], ['ht1', 'NSF HT1 — fluide caloporteur, contact fortuit possible', 'oui'],
  ['direct', 'Matériau apte au contact alimentaire (règlement 1935/2004)', 'oui'], ['h2', 'NSF H2 — aucun contact possible', 'non'], ['aucune', 'Aucune classe alimentaire', 'non']];
const maintClasseContact = (c) => (PMAINT_CLASSES.find((x) => x[0] === c) || [])[2] || '';
// classe enregistrée, ignorée quand elle contredit l'aptitude au contact (changée par une version antérieure)
function maintClasse(p) { const c = p && p.classeAlim; const v = maintClasseContact(c); return v && (!ON_VAL(p.contactAlimentaire) || ON_VAL(p.contactAlimentaire) === v) ? c : ''; }
const maintClasseCourt = (c) => ({ h1: 'NSF H1', '3h': 'NSF 3H', ht1: 'NSF HT1', direct: 'Contact alimentaire', h2: 'NSF H2', aucune: 'Non alimentaire' })[c] || '';

/* ---------- enregistrement : champs ajoutés (seulement ceux que le formulaire envoie : absents = gardés) ---------- */
const PMAINT_TEXTES = { classeRef: 80, couleur: 40, conditionnement: 200, temperature: 60, modeEmploi: 2000, phrasesH: 4000, epiConditions: 600, incompatibilites: 1000, secours: 2000, urgence: 200, fdsVersion: 30 };
function maintProduitPlus(s) {
  const o = {}; s = s || {}; const texteListe = (v) => uniq((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x));
  Object.keys(PMAINT_TEXTES).forEach((k) => { if (s[k] !== undefined) o[k] = String(s[k] == null ? '' : s[k]).trim().slice(0, PMAINT_TEXTES[k]); });
  if (s.nature !== undefined) o.nature = PMAINT_NATURES.some((x) => x[0] === s.nature) ? s.nature : '';
  if (s.forme !== undefined) o.forme = HYG_FORMES.some((x) => x[0] === s.forme) ? s.forme : '';
  if (s.mention !== undefined) o.mention = HYG_MENTIONS.some((x) => x[0] === s.mention) ? s.mention : '';
  if (s.pictos !== undefined) o.pictos = texteListe(s.pictos).filter((x) => HYG_PICTOS.some((y) => y[0] === x));
  if (s.epi !== undefined) o.epi = texteListe(s.epi).filter((x) => HYG_EPI.some((y) => y[0] === x));
  if (s.lien !== undefined) o.lien = lienNorm(s.lien); // 0.161.0-alpha.1 : page du produit chez son fournisseur
  // 0.168.0-alpha.1 : couleur du produit sur les impressions
  if (s.couleurFond !== undefined) o.couleurFond = impHex(s.couleurFond);
  ['fdsDate', 'ftDate'].forEach((k) => { if (s[k] !== undefined) o[k] = isoOK(s[k]) ? s[k] : ''; });
  if (Array.isArray(s.lieux)) o.lieux = texteListe(s.lieux); // 0.182.0-alpha.1 : lieux d'emploi ([] = partout)
  if (s.revendications !== undefined) o.revendications = texteListe(s.revendications);
  if (s.horsChai !== undefined) o.horsChai = texteListe(s.horsChai).filter((x) => !texteListe(s.revendications).includes(x));
  if (s.classeAlim !== undefined) { o.classeAlim = maintClasseContact(s.classeAlim) ? s.classeAlim : ''; if (o.classeAlim) o.contactAlimentaire = maintClasseContact(o.classeAlim); } // la classe donne l'aptitude
  return o;
}

/* ---------- lecture d'un document : nature et classe alimentaire ---------- */
function maintNatureDevine(texte) {
  const T = plier(String(texte || '')); if (!T.trim()) return ''; const conso = maintConsoDevine(texte); if (conso) return conso; // 0.163.0-alpha.1
  const R = [[/caloporteur|frigorigene|\bglycol|antigel/, 'caloporteur'], [/frein[- ]?filet|\bcolle\b|adhesif|mastic|pate a joint|etancheite|teflon|ptfe en ruban/, 'etancheite'], [/degripp|penetrant|aerosol technique|wd-?40/, 'degrippant'],
    [/\bgraisse/, 'graisse'], [/hydraulique|compresseur/, 'hydraulique'], [/\bhuile|lubrifi/, 'huile'], [/\bjoints?\b|garniture|membrane|manchette|presse-?etoupe/, 'joint'], [/solvant|degraiss/, 'solvant'], [/peinture|resine|epoxy|revetement|vernis/, 'revetement']];
  const r = R.find(([re]) => re.test(T)); return r ? r[1] : '';
}
// « NSF H1 », « H1 registered »… ; un document qui dit non apte n'a jamais de classe de contact
function maintClasseDetecter(texte) {
  const T = plier(String(texte || '')).replace(/\s+/g, ' '); const ca = maintContactDetecter(texte);
  const nsf = (c) => new RegExp(`(?:nsf[^.;]{0,40}\\b${c}\\b|\\b(?:categorie|classe|category|homologation|registration|enregistrement|grade)\\s*:?\\s*${c}\\b)`).test(T);
  if (ca !== 'non') { if (nsf('h1')) return 'h1'; if (nsf('ht1')) return 'ht1'; if (nsf('3h')) return '3h'; }
  if (nsf('h2')) return 'h2';
  return ca === 'oui' && /1935\/2004/.test(T) ? 'direct' : '';
}

/* ---------- matériel en contact avec le moût ou le vin ---------- */
const EQUIP_CONTACT_VIN = ['pressoir', 'reception', 'transfert', 'filtration', 'cuverie', 'tirage', 'degorgement'];
const equipContactPropose = (e) => (EQUIP_CONTACT_VIN.includes(equipCategorie(e)) ? 'oui' : 'non');
const equipContactVin = (e) => (e && ['oui', 'non'].includes(e.contactVin) ? e.contactVin : equipContactPropose(e));
// matériel d'une intervention : celui choisi, sinon celui de la ligne du plan (en service)
function maintMaterielDe(db, s) {
  const L = (db.lists && db.lists.equipements) || []; if (!s) return [];
  if (s.equipementId) return L.filter((x) => x && x.id === s.equipementId);
  const e = s.entreeId ? planMaintenance(db).find((x) => x && x.id === s.entreeId) : null; if (!e) return [];
  const ids = maintEquipements(db, e).map((c) => c.id); return L.filter((x) => x && ids.includes(x.id) && equipActif(x));
}

/* ---------- écarts : produit employé là où il ne devrait pas l'être ---------- */
// état de la cave à la date de l'intervention, seulement si un produit porte des revendications
function maintEcartsEtat(db, R0, s) { if (R0) return R0; if (!isoOK(s && s.date)) return null; try { return getR(db, s.date); } catch (e) { return null; } }
function maintProduitMotifs(db, p, M, R) {
  const out = []; if (!p || !M.length) return out;
  const contact = M.filter((e) => equipContactVin(e) === 'oui');
  if (contact.length && ON_VAL(p.contactAlimentaire) === 'non') out.push({ type: 'contact', equipementIds: contact.map((e) => e.id) });
  if (hygRevRenseigne(p) && R) {
    const chai = M.filter((e) => equipContactVin(e) === 'oui' || hygCibleEnChai(db, 'equipement', e.id));
    const Q = chai.length ? hygQualifsCave(R).map((q) => ({ q, statut: hygRevStatut(p, q) })).filter((x) => x.statut === 'horsChai' || x.statut === 'interdit') : [];
    if (Q.length) out.push({ type: 'revendication', equipementIds: chai.map((e) => e.id), qualifs: Q });
  }
  return out;
}
function maintProduitEcarts(db, R0, s) {
  if (!s || s.statut === 'ouverte') return []; const L = (Array.isArray(s.produits) ? s.produits : []).filter((l) => l && l.produitId); if (!L.length) return [];
  const M = maintMaterielDe(db, s); const P = L.map((l) => maintProdDef(db, l.produitId)); const R = P.some((p) => p && hygRevRenseigne(p)) ? maintEcartsEtat(db, R0, s) : null; const out = [];
  L.forEach((l, i) => {
    maintProduitMotifs(db, P[i], M, R).forEach((x) => out.push({ produitId: l.produitId, ...x }));
    if (isoOK(l.peremption) && isoOK(s.date) && l.peremption < s.date) out.push({ produitId: l.produitId, type: 'perime', equipementIds: M.map((e) => e.id), peremption: l.peremption });
  });
  return out;
}
function maintEcartTexte(db, x) {
  const p = maintProdDef(db, x.produitId); const nom = (p && p.nom) || x.produitId; const lib = (q) => (typeof qLabel === 'function' ? qLabel(q) : q);
  const mat = (x.equipementIds || []).map((id) => lbl(db, 'equipements', id)).filter(Boolean).slice(0, 4).join(', ');
  if (x.type === 'contact') return `${nom} n’est pas apte au contact alimentaire, employé sur un matériel en contact avec le moût ou le vin (${mat})`;
  if (x.type === 'perime') return `${nom} : lot à utiliser avant le ${fmtDate(x.peremption)}`;
  const Q = x.qualifs || []; const hc = Q.filter((y) => y.statut === 'horsChai').map((y) => lib(y.q)); const ni = Q.filter((y) => y.statut === 'interdit').map((y) => lib(y.q));
  return [hc.length ? `${nom} : hors chai seulement en ${hc.join(', ')}, employé en chai (${mat})` : '', ni.length ? `${nom} : non autorisé en ${ni.join(', ')} (${mat})` : ''].filter(Boolean).join(' ; ');
}
const maintNonConformes = (db, du, au) => (db.maintenance || []).filter((m) => m && Array.isArray(m.ecarts) && m.ecarts.length && (!du || m.date >= du) && (!au || m.date <= au));
// produits à ranger à part dans une intervention : { produitId: 'non alimentaire, BIO' }
function maintProduitsInterditsIci(db, R0, s) {
  const M = maintMaterielDe(db, s); const out = {}; if (!M.length) return out; const P = produitsMaint(db); const R = P.some(hygRevRenseigne) ? maintEcartsEtat(db, R0, s) : null;
  P.forEach((p) => { const L = maintProduitMotifs(db, p, M, R); if (L.length) out[p.id] = L.map((x) => (x.type === 'contact' ? 'non alimentaire' : x.qualifs.map((y) => (typeof qLabel === 'function' ? qLabel(y.q) : y.q)).join(', '))).join(', '); });
  return out;
}

/* ---------- lots du fournisseur et péremption ---------- */
function maintLotsDuProduit(db, pid) {
  const M = new Map(); const de = (n) => { const k = hygLotCle(n); if (!k) return null; if (!M.has(k)) M.set(k, { numLot: String(n).trim(), peremption: '', recuLe: '', recu: 0, n: 0, qty: 0, derniere: '', materiels: [] }); return M.get(k); };
  mouvementsMaint(db, pid).filter((m) => m.type === 'entree' && m.numLot).sort(maintMouvOrdre).forEach((m) => { const x = de(m.numLot); if (!x) return; x.recu += num(m.qty); if (!x.recuLe) x.recuLe = m.date; if (isoOK(m.peremption)) x.peremption = m.peremption; });
  maintProduitUsages(db, pid).filter((u) => u.l.numLot).forEach((u) => { const x = de(u.l.numLot); if (!x) return; x.n += 1; x.qty += num(u.l.qty); if (u.m.date > x.derniere) x.derniere = u.m.date; if (!x.peremption && isoOK(u.l.peremption)) x.peremption = u.l.peremption; if (u.materiel && !x.materiels.includes(u.materiel)) x.materiels.push(u.materiel); });
  consoUsages(db, pid).filter((u) => u.l.numLot).forEach((u) => { const x = de(u.l.numLot); if (!x) return; x.n += 1; x.qty += num(u.l.qty); if (u.date > x.derniere) x.derniere = u.date; if (!x.peremption && isoOK(u.l.peremption)) x.peremption = u.l.peremption; const f = `${u.nom} ${u.code}`.trim(); if (!x.materiels.includes(f)) x.materiels.push(f); }); // 0.182.0-alpha.1 : flacons
  return [...M.values()].map((x) => ({ ...x, recu: r2(x.recu), qty: r2(x.qty) })).sort((a, b) => String(b.recuLe || b.derniere).localeCompare(String(a.recuLe || a.derniere)));
}
// lot proposé dans une intervention : le dernier utilisé ou reçu
function maintDernierLot(db, pid) {
  const E = mouvementsMaint(db, pid).filter((m) => m.type === 'entree' && m.numLot).map((m) => ({ date: m.date, numLot: m.numLot, peremption: isoOK(m.peremption) ? m.peremption : '' }));
  const U = maintProduitUsages(db, pid).filter((u) => u.l.numLot).map((u) => ({ date: u.m.date, numLot: u.l.numLot, peremption: isoOK(u.l.peremption) ? u.l.peremption : '' }));
  consoUsages(db, pid).filter((u) => u.l.numLot).forEach((u) => U.push({ date: u.date, numLot: u.l.numLot, peremption: isoOK(u.l.peremption) ? u.l.peremption : '' })); // 0.182.0-alpha.1
  const L = [...E, ...U].sort((a, b) => String(b.date).localeCompare(String(a.date))); if (!L.length) return null;
  const x = L[0]; const avec = x.peremption ? x : L.find((y) => hygLotCle(y.numLot) === hygLotCle(x.numLot) && y.peremption) || x; return { numLot: x.numLot, peremption: avec.peremption };
}
