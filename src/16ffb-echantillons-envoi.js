/* ============ ÉCHANTILLONS : ENVOI AVEC LE N° DE COMMANDE DU LABORATOIRE, RECHERCHE, RÉSULTATS SAISIS À LA MAIN (0.178.0-alpha.1) ============
   - echantillons[].commande : n° de commande (ou de demande) du laboratoire, saisi à l'envoi, le même pour tous les échantillons de l'envoi ;
     imprimé sur la feuille d'envoi, cherché (Échantillons, recherche de l'en-tête), reconnu dans un bulletin qui le cite : ses échantillons sont
     proposés, et rattachés d'office quand un seul désigne le même vin ;
   - analyse saisie à la main depuis la fiche d'un échantillon : analyseSave (31-crud) garde l'échantillon, qui passe « reçu ». */
const ECH_COMMANDE_MAX = 40;
const echCommandeNorm = (v) => echTexte(v, ECH_COMMANDE_MAX).replace(/\s+/g, ' ');
// envoi (ou correction d'un envoi) : s = { commande, labo } ; un champ absent est gardé, un champ vide est retiré
function echantillonsEnvoyer(db, ids, s, uid, maintenant) {
  const x = s || {}; const L = (ids || []).map((id) => echDe(db, id)).filter(Boolean); if (!L.length) return fail('Aucun échantillon choisi.');
  if (x.commande !== undefined && String(x.commande || '').trim().length > ECH_COMMANDE_MAX) return fail(`N° de commande : au plus ${ECH_COMMANDE_MAX} caractères.`, { champ: 'commande' });
  if (L.some((e) => echStatut(db, e) === 'annule')) return fail('Un échantillon annulé ne s’envoie pas : remettez-le d’abord à « prélevé ».');
  const aEnvoyer = L.filter((e) => echStatut(db, e) === 'preleve').map((e) => e.id); if (aEnvoyer.length) { const r = echantillonsStatut(db, aEnvoyer, 'envoye', uid, maintenant); if (!r.ok) return r; }
  const le = maintenant || new Date().toISOString();
  L.forEach((e) => { if (x.commande !== undefined) { const c = echCommandeNorm(x.commande); if (c) e.commande = c; else delete e.commande; } if (x.labo !== undefined) e.labo = echTexte(x.labo, ECH_LABO_MAX); e.maj = le; });
  return okr({ n: L.length, envoyes: aEnvoyer.length });
}
// valeurs proposées à l'envoi : laboratoire commun aux échantillons choisis, sinon le dernier utilisé ; n° de commande déjà saisi s'il est commun
function echEnvoiPropose(db, ids) {
  const L = (ids || []).map((id) => echDe(db, id)).filter(Boolean); const un = (k) => { const V = uniq(L.map((e) => e[k] || '').filter(Boolean)); return V.length === 1 ? V[0] : ''; };
  const der = echantillons(db).filter((e) => e.labo && isoOK(e.envoyeLe)).sort((a, b) => String(b.envoyeLe).localeCompare(String(a.envoyeLe)))[0];
  return { commande: un('commande'), labo: un('labo') || (L.some((e) => e.labo) ? '' : (der && der.labo) || '') };
}
// recherche dans la liste et dans l'en-tête : code, n° de commande, n° du laboratoire, cuve, lot ou préparation, laboratoire
function echChercher(db, R, q) {
  const t = norm(String(q || '')).trim(); if (t.length < 2) return []; const has = (s) => !!s && norm(String(s)).includes(t);
  return echantillons(db).filter((e) => has(e.code) || has(e.commande) || has(e.numeroLabo) || has(e.labo) || has(echCibleTexte(db, R, e))).sort((a, b) => String(b.date).localeCompare(String(a.date)) || frCompareNum(a.code, b.code));
}
const echEnvoiEntetes = (db, ids) => ((ids || []).some((id) => (echDe(db, id) || {}).commande) ? [...ECH_ENVOI_ENTETES.slice(0, 4), 'N° de commande', ECH_ENVOI_ENTETES[4]] : ECH_ENVOI_ENTETES);
const echEnvoiTable = (db, R, ids) => { const avec = echEnvoiEntetes(db, ids).length > ECH_ENVOI_ENTETES.length; const L = echEnvoiLignes(db, R, ids); if (!avec) return L; const E = ids.map((id) => echDe(db, id)).filter(Boolean); return L.map((r, i) => [...r.slice(0, 4), E[i].commande || '', r[4]]); };
// n° de commande en attente cités dans le texte d'un bulletin (mot entier ; au moins quatre signes dont un chiffre)
function echCommandesCitees(db, texte) {
  const T = ` ${bulNorm(texte)} `; if (T.length < 6) return [];
  return uniq(echEnAttente(db).map((e) => e.commande || '').filter((c) => { const k = bulNorm(c); return k.replace(/ /g, '').length >= 4 && /\d/.test(k) && T.includes(` ${k} `); }));
}
// lignes de la revue rattachées par le n° de commande : un seul échantillon de la commande désigne ce vin, ou un seul échantillon et un seul résultat
// → { [k]: { echantillonId?, proposes } }
function echRapprocherCommande(db, rows, commandes) {
  const C = new Set(commandes || []); const out = {}; if (!C.size) return out; const L = Array.isArray(rows) ? rows : []; const pris = new Set(L.map((r) => r.echantillonId).filter(Boolean));
  const att = echEnAttente(db).filter((e) => e.commande && C.has(e.commande) && !pris.has(e.id)); const libres = L.filter((r) => r && !r.echantillonId && !r.deja); if (!att.length || !libres.length) return out;
  libres.forEach((r) => {
    const M = att.filter((e) => echAUneCible(r) && echMemeCible(e, r)); const seul = M.length === 1 && !libres.some((x) => x !== r && echAUneCible(x) && echMemeCible(M[0], x));
    if (seul) out[r.k] = { echantillonId: M[0].id, proposes: [] };
    else if (att.length === 1 && libres.length === 1 && !echAUneCible(r)) out[r.k] = { echantillonId: att[0].id, proposes: [] };
    else { const P = (echAUneCible(r) ? M : att).slice(0, ECH_PROPOSES_MAX).map((e) => e.id); if (P.length) out[r.k] = { echantillonId: '', proposes: P }; }
  });
  const donnes = new Set(Object.values(out).map((x) => x.echantillonId).filter(Boolean)); Object.keys(out).forEach((k) => { if (!out[k].echantillonId) out[k].proposes = out[k].proposes.filter((id) => !donnes.has(id)); });
  return out;
}
// échantillon qui a perdu sa dernière analyse : de nouveau envoyé (ou prélevé)
function echApresAnalyse(db, echId, maintenant) {
  const e = echId ? echDe(db, echId) : null; if (!e || e.statut === 'annule') return; const A = echAnalyses(db, echId); const le = maintenant || new Date().toISOString();
  if (A.length) { e.analyseIds = uniq([...(Array.isArray(e.analyseIds) ? e.analyseIds : []).filter((id) => A.some((a) => a.id === id)), ...A.map((a) => a.id)]); if (e.statut !== 'recu') { e.statut = 'recu'; e.recuLe = le.slice(0, 10); } } else if (e.statut === 'recu') { e.statut = e.envoyeLe ? 'envoye' : 'preleve'; delete e.recuLe; e.analyseIds = []; }
  e.maj = le;
}
