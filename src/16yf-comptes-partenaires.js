/* Œnotrack 0.134.0-alpha.1 — comptes de propriété des partenaires (vins confiés : travail à façon, stockage, échanges).
   Choix de l'exploitation (18/12/2026) : « la propriété n'est pas une donnée du vin, du lot ni de la cuve, c'est une donnée annexe qui
   peut bouger » ; compte « par catégorie de vin » ; lots attribués « facultatifs et modifiables » ; pertes « au taux convenu par client »
   (% par an du solde) ; changement de nature d'un lot attribué « proposé, à valider ».
   - option de l'exploitation, désactivée par défaut : settings.partenairesComptes = { actif, par, le } ;
   - fiche du partenaire : apporteurs[].compte = { client, relation, taux (% par an), facon (statut du formulaire AIDAC) } ;
   - compte = suite de mouvements datés (db.comptesMouvements), un solde par catégorie (nature, couleur, appellation, revendication,
     millésime) : le vin circule librement (ouillages, pleins, assemblages ne changent pas les comptes) ;
   - contrôle par catégorie : stock de la cave (lots) ≥ somme des comptes des clients, sinon écart signalé (jamais un refus) ;
   - lots attribués (db.comptesAttributions) : facultatifs ; quand un lot attribué change de nature ou passe dans un autre lot,
     Œnotrack propose de reporter le compte (mouvement « changement de catégorie ») ou de suivre le nouveau lot ;
   - document préparatoire : ne remplace ni la comptabilité matières ni les registres tenus pour la douane (étude des partenaires, § 2.5). */

const PC_NATURES = [{ id: 'mout', label: 'Moût' }, { id: 'vin', label: 'Vin en vrac' }, { id: 'tirage', label: 'Sur lattes (tirage)' }, { id: 'flacons', label: 'Flacons' }];
const PC_TYPES = [
  { id: 'confie', label: 'Vin confié par le client', court: 'Confié' },
  { id: 'restitue', label: 'Vin restitué au client', court: 'Restitué' },
  { id: 'cession', label: 'Cession de propriété', court: 'Cession' },
  { id: 'echange', label: 'Échange de catégorie', court: 'Échange' },
  { id: 'conversion', label: 'Changement de catégorie (le vin a changé de nature)', court: 'Changement de catégorie' },
  { id: 'perte', label: 'Pertes convenues', court: 'Pertes' },
  { id: 'ajustement', label: 'Ajustement', court: 'Ajustement' }];
const PC_SENS = [{ id: 'au_client', label: 'Vous cédez du vin au client (son compte augmente)' }, { id: 'du_client', label: 'Le client vous cède du vin (son compte diminue)' }];
const PC_RELATIONS = [{ id: 'facon', label: 'Travail à façon (le vin revient au client)' }, { id: 'stockage', label: 'Stockage, relogement' }, { id: 'autre', label: 'Autre' }];
const PC_COULEURS = ['blanc', 'rose', 'rouge'];
const PC_TAUX_MAX = 20;
const PC_TOLERANCE_L = 0.5;
const PC_MOUV_MAX = 20000;
const PC_ATTR_MAX = 5000;
const PC_MENTION = 'Document préparatoire : ne remplace ni la comptabilité matières ni les registres tenus pour la douane.';
const pcTypeDef = (id) => PC_TYPES.find((t) => t.id === id) || null;
const pcNatureLabel = (id) => (PC_NATURES.find((n) => n.id === id) || { label: id || '' }).label;
const pcRond = (v) => Math.round(num(v) * 100) / 100;

/* ---------- option ---------- */
const pcReglage = (db) => { const s = (db && db.settings && db.settings.partenairesComptes) || {}; return { actif: s.actif === true, par: s.par || '', le: s.le || '' }; };
const pcActif = (db) => pcReglage(db).actif;
function pcActiver(db, actif, uid, maintenant) {
  db.settings = db.settings || {};
  db.settings.partenairesComptes = { ...(db.settings.partenairesComptes || {}), actif: !!actif, par: uid || '', le: maintenant || new Date().toISOString() };
  return okr({ actif: !!actif });
}

/* ---------- fiche du partenaire ---------- */
const PC_FACONS = () => DECL_FACON.filter((x) => x.id);
// compte de la fiche : refus { msg, champ } ou { compte }
function pcCompteNorm(c) {
  const x = c && typeof c === 'object' ? c : {};
  const tauxTxt = x.taux == null ? '' : String(x.taux).trim(); let taux = null;
  if (tauxTxt !== '') { if (!hasNum(tauxTxt)) return { msg: 'Taux de pertes : nombre attendu (en % par an).', champ: 'compte.taux' }; taux = num(tauxTxt); if (taux < 0 || taux > PC_TAUX_MAX) return { msg: `Taux de pertes : entre 0 et ${PC_TAUX_MAX} % par an.`, champ: 'compte.taux' }; }
  const relation = PC_RELATIONS.some((r) => r.id === x.relation) ? x.relation : '';
  const facon = PC_FACONS().some((r) => r.id === x.facon) ? x.facon : '';
  return { compte: { ...x, client: !!x.client, relation, taux, facon } };
}
const pcCompteDe = (a) => (a && a.compte && typeof a.compte === 'object' ? a.compte : {});
const pcClient = (a) => !!pcCompteDe(a).client;
const pcPartenaire = (db, id) => ((db && db.apporteurs) || []).find((a) => a && a.id === id) || null;
const pcTaux = (db, pid) => { const t = pcCompteDe(pcPartenaire(db, pid)).taux; return t == null || !(num(t) > 0) ? 0 : num(t); };
// clients : partenaires marqués « client », plus ceux qui ont des mouvements (marque retirée depuis)
function pcClients(db) {
  const avec = new Set(((db && db.comptesMouvements) || []).map((m) => m && m.partenaireId).filter(Boolean));
  return ((db && db.apporteurs) || []).filter((a) => a && (pcClient(a) || avec.has(a.id)));
}

/* ---------- catégories ---------- */
const PC_CAT_CHAMPS = ['nature', 'couleur', 'appellationId', 'qualif', 'millesime'];
function pcCatNorm(c) {
  const x = c && typeof c === 'object' ? c : {};
  return { nature: PC_NATURES.some((n) => n.id === x.nature) ? x.nature : '', couleur: PC_COULEURS.includes(x.couleur) ? x.couleur : '', appellationId: String(x.appellationId || '').trim().slice(0, 80),
    qualif: String(x.qualif || '').trim().slice(0, 80), millesime: String(x.millesime == null ? '' : x.millesime).trim().slice(0, 8) };
}
const pcCatCle = (c) => { const n = pcCatNorm(c); return PC_CAT_CHAMPS.map((k) => n[k]).join('|'); };
const pcCatDeCle = (k) => { const p = String(k || '').split('|'); return pcCatNorm({ nature: p[0], couleur: p[1], appellationId: p[2], qualif: p[3], millesime: p[4] }); };
function pcCatTexte(db, c) {
  const n = pcCatNorm(c); const ap = n.appellationId ? ((db && db.lists && db.lists.appellations) || []).find((x) => x && x.id === n.appellationId) : null;
  return [pcNatureLabel(n.nature), n.couleur ? couleurLabel(db, n.couleur) : '', ap ? ap.label : n.appellationId ? `(${n.appellationId})` : '', n.qualif ? qLabel(n.qualif) : '', n.millesime ? millesimeAffiche(n.millesime) : ''].filter(Boolean).join(' · ');
}

/* ---------- état réel d'un lot ou d'un lot fini (stock de la cave) ---------- */
const PC_MEMO = new WeakMap();
function pcMemo(R) { if (!R || typeof R !== 'object') return {}; let m = PC_MEMO.get(R); if (!m) { m = { app: {}, vrac: null }; PC_MEMO.set(R, m); } return m; }
function pcAppLot(db, R, lotId) {
  const m = pcMemo(R); if (m.app[lotId] !== undefined) return m.app[lotId];
  let id = ''; try { const L = lotAppellations(db, R, lotId); const t = L[0]; id = t && t.appId && t.part > 0.5 - 1e-9 ? t.appId : ''; } catch (e) { id = ''; }
  m.app[lotId] = id; return id;
}
function pcVracParLot(R) {
  const m = pcMemo(R); if (m.vrac) return m.vrac; const v = {};
  Object.values((R && R.portions) || {}).forEach((p) => { if (p && p.lotId && p.vol > 0.005) v[p.lotId] = (v[p.lotId] || 0) + p.vol; });
  m.vrac = v; return v;
}
// lot : nature d'après le tirage (sur lattes) ou la phase du stade (moût), sinon vin ; volume en vrac ou sur lattes
function pcLotEtat(db, R, lotId) {
  const l = (R && R.lots && R.lots[lotId]) || ((db && db.lots) || []).find((x) => x && x.id === lotId); if (!l) return null;
  const t = R && R.tir && R.tir[lotId]; const tirage = !!(t && num(t.nb) > 0);
  const nature = tirage ? 'tirage' : opPhaseLot(db, R, lotId) === 'mout' ? 'mout' : 'vin';
  const volL = tirage ? drmStockLattesL(R, t) : num(pcVracParLot(R)[lotId]);
  const cat = pcCatNorm({ nature, couleur: l.couleur, appellationId: pcAppLot(db, R, lotId), qualif: l.qualif, millesime: l.millesime });
  return { kind: 'lot', id: lotId, code: l.code || '', cat, cle: pcCatCle(cat), volL: pcRond(volL), nb: tirage ? num(t.nb) : 0 };
}
// lot fini : flacons produits encore comptés (remises en cercle, sorties et excédents d'inventaire déduits) ; 0.138.0-alpha.1 : vendus = flacons
// vendus d'après les saisies de la DRM, répartis par pcFinisVendus (le contrôle des comptes les passe ; sans eux : non déduits)
function pcFiniEtat(db, R, finiId, vendus) {
  const f = ((db && db.lotsFinis) || []).find((x) => x && x.id === finiId); if (!f) return null;
  const src = (f.sourceLotId && ((R && R.lots && R.lots[f.sourceLotId]) || ((db && db.lots) || []).find((x) => x && x.id === f.sourceLotId))) || {};
  const remis = typeof finiRemis === 'function' ? num(finiRemis(db, finiId)) : 0; const mv = typeof finiMouvements === 'function' ? num(finiMouvements(db, finiId, { tous: true }).net) : 0;
  const nb = Math.max(0, num(f.nb) - remis + mv - num(vendus && vendus[finiId])); const vb = num(f.volBouteilleL) || DRM_BOUTEILLE_L;
  const cat = pcCatNorm({ nature: 'flacons', couleur: f.couleur || src.couleur, appellationId: f.sourceLotId ? pcAppLot(db, R, f.sourceLotId) : '', qualif: f.qualif || src.qualif, millesime: f.millesime != null && f.millesime !== '' ? f.millesime : src.millesime });
  return { kind: 'fini', id: finiId, code: f.code || '', cat, cle: pcCatCle(cat), volL: pcRond(nb * vb), nb };
}
const pcEtat = (db, R, cible, vendus) => (!cible ? null : cible.kind === 'fini' ? pcFiniEtat(db, R, cible.id, vendus) : pcLotEtat(db, R, cible.id));
// stock de la cave par catégorie
function pcStockPhysique(db, R, vendus) {
  const out = {}; const add = (e) => { if (!e || !(e.volL > 0.005 || e.nb > 0)) return; const o = out[e.cle] || (out[e.cle] = { cle: e.cle, cat: e.cat, volL: 0, nb: 0, cibles: [] }); o.volL = pcRond(o.volL + e.volL); o.nb += e.nb; o.cibles.push({ kind: e.kind, id: e.id, code: e.code, volL: e.volL, nb: e.nb }); };
  const ids = new Set([...Object.keys(pcVracParLot(R)), ...Object.keys((R && R.tir) || {}).filter((k) => num(R.tir[k].nb) > 0)]);
  ids.forEach((id) => add(pcLotEtat(db, R, id)));
  ((db && db.lotsFinis) || []).forEach((f) => { if (f && f.id) add(pcFiniEtat(db, R, f.id, vendus)); });
  return out;
}

/* ---------- mouvements ---------- */
const pcMouvements = (db) => ((db && db.comptesMouvements) || []).filter((m) => m && m.id && m.partenaireId);
const pcMouvTri = (a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.le || '').localeCompare(String(b.le || '')) || String(a.id).localeCompare(String(b.id));
// effets d'un mouvement sur les catégories du compte : [{ cle, cat, volL (signé), nb (signé) }]
function pcEffets(m) {
  const c = pcCatNorm(m.cat); const v = num(m.volL); const nb = Math.round(num(m.nb)); const k = pcCatCle(c);
  const un = (s) => [{ cle: k, cat: c, volL: s * v, nb: s * nb }];
  switch (m.type) {
    case 'confie': return un(1);
    case 'restitue': case 'perte': return un(-1);
    case 'cession': return un(m.sens === 'au_client' ? 1 : -1);
    case 'ajustement': return un(1);
    case 'echange': case 'conversion': { const vc = pcCatNorm(m.versCat); return [{ cle: k, cat: c, volL: -v, nb: -nb }, { cle: pcCatCle(vc), cat: vc, volL: num(m.versVolL), nb: Math.round(num(m.versNb)) }]; }
    default: return [];
  }
}
// soldes : { [partenaire]: { [catégorie]: { cle, cat, volL, nb, n } } } à une date (comprise)
function pcComptes(db, o) {
  const x = o || {}; const out = {};
  pcMouvements(db).filter((m) => (!x.partenaireId || m.partenaireId === x.partenaireId) && (!x.date || m.date <= x.date) && m.id !== x.sauf).sort(pcMouvTri).forEach((m) => {
    const P = out[m.partenaireId] || (out[m.partenaireId] = {});
    pcEffets(m).forEach((e) => { const s = P[e.cle] || (P[e.cle] = { cle: e.cle, cat: e.cat, volL: 0, nb: 0, n: 0 }); s.volL = pcRond(s.volL + e.volL); s.nb += e.nb; s.n += 1; });
  });
  return out;
}
const pcSolde = (db, pid, cle, date) => { const s = ((pcComptes(db, { partenaireId: pid, date })[pid]) || {})[cle]; return s ? s.volL : 0; };
// premier moment où un compte deviendrait négatif (suite des mouvements d'un client) : null si aucun
function pcPremierDecouvert(db, pid) {
  const P = {}; let res = null;
  pcMouvements(db).filter((m) => m.partenaireId === pid).sort(pcMouvTri).some((m) => pcEffets(m).some((e) => { P[e.cle] = pcRond((P[e.cle] || 0) + e.volL); if (P[e.cle] < -PC_TOLERANCE_L) { res = { m, cle: e.cle, solde: P[e.cle] }; return true; } return false; }));
  return res;
}
function pcMouvControle(db, s) {
  const x = s && typeof s === 'object' ? s : {};
  const date = String(x.date || '').trim(); if (!isoValide(date)) return { msg: 'Indiquez la date du mouvement.', champ: 'date' };
  const p = pcPartenaire(db, x.partenaireId); if (!p) return { msg: 'Choisissez le client.', champ: 'partenaireId' };
  if (!pcTypeDef(x.type)) return { msg: 'Choisissez le type de mouvement.', champ: 'type' };
  const cat = pcCatNorm(x.cat); if (!cat.nature) return { msg: 'Choisissez la nature du vin (moût, vin en vrac, sur lattes, flacons).', champ: 'cat.nature' };
  const vTxt = String(x.volL == null ? '' : x.volL).trim(); if (!hasNum(vTxt)) return { msg: 'Indiquez le volume en litres.', champ: 'volL' };
  const volL = pcRond(vTxt); if (x.type === 'ajustement' ? Math.abs(volL) < 0.005 : !(volL > 0)) return { msg: x.type === 'ajustement' ? 'Volume de l’ajustement : différent de zéro (négatif pour diminuer le compte).' : 'Le volume doit être positif.', champ: 'volL' };
  const nbT = String(x.nb == null ? '' : x.nb).trim(); let nb = null; if (nbT) { if (!/^-?\d+$/.test(nbT.replace(/\s/g, '')) || (x.type !== 'ajustement' && num(nbT) < 0)) return { msg: 'Nombre de flacons : nombre entier.', champ: 'nb' }; nb = num(nbT); }
  const m = { date, partenaireId: p.id, type: x.type, cat, volL, ...(nb != null && cat.nature === 'flacons' ? { nb } : {}) };
  if (x.type === 'cession') { if (!PC_SENS.some((y) => y.id === x.sens)) return { msg: 'Précisez le sens de la cession.', champ: 'sens' }; m.sens = x.sens; }
  if (x.type === 'echange' || x.type === 'conversion') {
    const vc = pcCatNorm(x.versCat); if (!vc.nature) return { msg: 'Choisissez la nature de la catégorie reçue en échange.', champ: 'versCat.nature' };
    if (pcCatCle(vc) === pcCatCle(cat)) return { msg: 'La catégorie reçue doit différer de la catégorie cédée.', champ: 'versCat.nature' };
    const w = String(x.versVolL == null ? '' : x.versVolL).trim(); if (!hasNum(w) || !(num(w) > 0)) return { msg: 'Indiquez le volume reçu dans la nouvelle catégorie.', champ: 'versVolL' };
    m.versCat = vc; m.versVolL = pcRond(w); const vn = String(x.versNb == null ? '' : x.versNb).trim(); if (vn && vc.nature === 'flacons') { if (!/^\d+$/.test(vn)) return { msg: 'Nombre de flacons : nombre entier.', champ: 'versNb' }; m.versNb = num(vn); }
  }
  const motif = String(x.motif || '').trim().slice(0, 300); if (x.type === 'ajustement' && !motif) return { msg: 'Indiquez le motif de l’ajustement.', champ: 'motif' };
  if (motif) m.motif = motif;
  const piece = String(x.piece || '').trim().slice(0, 80); if (piece) m.piece = piece;
  const notes = String(x.notes || '').slice(0, 1000); if (notes.trim()) m.notes = notes;
  const lotIds = uniq((Array.isArray(x.lotIds) ? x.lotIds : []).filter((id) => (db.lots || []).some((l) => l.id === id) || (db.lotsFinis || []).some((f) => f.id === id))); if (lotIds.length) m.lotIds = lotIds;
  if (x.opId && (db.ops || []).some((o) => o.id === x.opId)) m.opId = x.opId;
  return { m };
}
function pcMouvSave(db, s, id, uid, maintenant, opts) {
  if (!Array.isArray(db.comptesMouvements)) db.comptesMouvements = [];
  const r = pcMouvControle(db, s); if (r.msg) return fail(r.msg, { champ: r.champ });
  const old = id ? db.comptesMouvements.find((m) => m && m.id === id) : null; if (id && !old) return fail('Mouvement introuvable.');
  // 0.138.0-alpha.1 : un mouvement créé par une opération, ou une moitié de transfert, se modifie par son origine
  if (old && !(opts && opts.interne)) { const g = pcMouvProtege(db, old); if (g) return fail(g); }
  if (!old && db.comptesMouvements.length >= PC_MOUV_MAX) return fail(`Au plus ${PC_MOUV_MAX} mouvements.`);
  const le = maintenant || new Date().toISOString();
  const neuf = { ...(old || {}), ...r.m, id: old ? old.id : nid(db, 'pcm'), par: old ? old.par : uid || '', le: old ? old.le : le, ...(old ? { maj: le, majPar: uid || '' } : {}) };
  ['sens', 'versCat', 'versVolL', 'versNb', 'nb', 'motif', 'piece', 'notes', 'lotIds', 'opId'].forEach((k) => { if (!(k in r.m)) delete neuf[k]; });
  if (opts && opts.interne) { if (s.lie) neuf.lie = s.lie; if (s.transfert) neuf.transfert = s.transfert; } // 0.138.0-alpha.1
  const avant = db.comptesMouvements.slice();
  if (old) db.comptesMouvements[db.comptesMouvements.indexOf(old)] = neuf; else db.comptesMouvements.push(neuf);
  // jamais un compte négatif, à aucun moment (le mouvement corrigé peut rendre un mouvement suivant impossible)
  const dec = pcPremierDecouvert(db, neuf.partenaireId);
  if (dec) { db.comptesMouvements = avant; const c = pcCatDeCle(dec.cle); return fail(`Le compte de ${pcPartenaire(db, neuf.partenaireId).nom} en « ${pcCatTexte(db, c)} » deviendrait négatif le ${fmtDate(dec.m.date)} (${fmtL(dec.solde)}).`, { champ: 'volL' }); }
  if (old && old.partenaireId !== neuf.partenaireId) { const d2 = pcPremierDecouvert(db, old.partenaireId); if (d2) { db.comptesMouvements = avant; return fail(`Le compte de ${pcPartenaire(db, old.partenaireId).nom} deviendrait négatif le ${fmtDate(d2.m.date)}.`, { champ: 'partenaireId' }); } }
  return okr({ id: neuf.id });
}
function pcMouvDelete(db, id, opts) {
  const L = db.comptesMouvements || []; const m = L.find((x) => x && x.id === id); if (!m) return fail('Mouvement introuvable.');
  if (!(opts && opts.interne)) { const g = pcMouvProtege(db, m); if (g) return fail(g); }
  const avant = L.slice(); db.comptesMouvements = L.filter((x) => x !== m);
  const dec = pcPremierDecouvert(db, m.partenaireId); if (dec) { db.comptesMouvements = avant; return fail(`Sans ce mouvement, le compte de ${pcPartenaire(db, m.partenaireId).nom} deviendrait négatif le ${fmtDate(dec.m.date)}.`); }
  return okr();
}
const pcMouvTexte = (db, m) => { if (m && m.transfert && m.type === 'cession') { const autre = pcPartenaire(db, m.sens === 'au_client' ? m.transfert.de : m.transfert.vers); return m.sens === 'au_client' ? `Transfert reçu de ${(autre || {}).nom || '?'}` : `Transfert vers ${(autre || {}).nom || '?'}`; } const t = pcTypeDef(m.type) || { court: m.type }; return `${t.court}${m.type === 'cession' ? ` (${m.sens === 'au_client' ? 'au client' : 'du client'})` : ''}`; };

/* ---------- pertes convenues (% par an du solde) ---------- */
const pcJours = (a, b) => Math.max(0, Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000));
// perte due d'une catégorie depuis la dernière perte constatée (sinon depuis le premier mouvement) jusqu'à la date
function pcPerteDue(db, pid, cle, date) {
  const taux = pcTaux(db, pid); const L = pcMouvements(db).filter((m) => m.partenaireId === pid && m.date <= date).sort(pcMouvTri);
  const touche = L.filter((m) => pcEffets(m).some((e) => e.cle === cle)); if (!touche.length || !(taux > 0)) return { volL: 0, taux, depuis: '', jours: 0, moyenneL: 0 };
  const pertes = touche.filter((m) => m.type === 'perte' && pcCatCle(m.cat) === cle); const depuis = pertes.length ? pertes[pertes.length - 1].date : touche[0].date;
  let solde = 0; touche.filter((m) => m.date <= depuis).forEach((m) => pcEffets(m).forEach((e) => { if (e.cle === cle) solde += e.volL; }));
  let integ = 0; let prev = depuis;
  touche.filter((m) => m.date > depuis).forEach((m) => { integ += Math.max(0, solde) * pcJours(prev, m.date); prev = m.date; pcEffets(m).forEach((e) => { if (e.cle === cle) solde += e.volL; }); });
  integ += Math.max(0, solde) * pcJours(prev, date); const jours = pcJours(depuis, date);
  const v = Math.round(((taux / 100) * integ / 365) * 10) / 10;
  return { volL: Math.min(v, Math.max(0, pcRond(solde))), taux, depuis, jours, moyenneL: jours ? pcRond(integ / jours) : pcRond(solde) };
}
function pcPertesDues(db, pid, date) {
  const P = pcComptes(db, { partenaireId: pid, date })[pid] || {};
  return Object.values(P).map((s) => ({ cle: s.cle, cat: s.cat, solde: s.volL, ...pcPerteDue(db, pid, s.cle, date) })).filter((x) => x.volL >= 0.1);
}
function pcPertesConstater(db, pid, date, uid, maintenant) {
  if (!isoValide(date)) return fail('Indiquez la date.', { champ: 'date' }); const p = pcPartenaire(db, pid); if (!p) return fail('Client introuvable.');
  const L = pcPertesDues(db, pid, date); if (!L.length) return fail('Aucune perte convenue à constater à cette date.');
  for (const x of L) { const r = pcMouvSave(db, { date, partenaireId: pid, type: 'perte', cat: x.cat, volL: x.volL, motif: `Pertes convenues : ${fmt(x.taux, 2)} % par an du ${fmtDate(x.depuis)} au ${fmtDate(date)}` }, null, uid, maintenant); if (!r.ok) return r; }
  return okr({ n: L.length, volL: pcRond(sum(L, (x) => x.volL)) });
}

/* ---------- lots attribués (facultatifs, modifiables) ---------- */
const pcAttributions = (db) => ((db && db.comptesAttributions) || []).filter((a) => a && a.id && a.partenaireId && a.cible && a.cible.id);
const pcAttributionDe = (db, kind, id) => pcAttributions(db).find((a) => a.cible.kind === kind && a.cible.id === id) || null;
// 0.138.0-alpha.1 : une attribution peut ne porter que sur une partie du lot (part : volume ou flacons) ; fraction du lot = volume attribué ÷ lot
const pcAttributionsCible = (db, kind, id) => pcAttributions(db).filter((a) => a.cible.kind === kind && a.cible.id === id);
const pcPart = (a) => (a && a.part && num(a.lotVolL) > 0.005 ? Math.min(1, num(a.volL) / num(a.lotVolL)) : 1);
// volume (et flacons) d'un lot attribué au client aujourd'hui : tout le lot, ou sa part
const pcAttribueEtat = (a, e) => (!e ? null : { ...e, volL: pcRond(e.volL * pcPart(a)), nb: Math.round(num(e.nb) * pcPart(a)) });
const pcCibleCle = (c) => `${c.kind}:${c.id}`;
function pcAttribuer(db, R, s, uid, maintenant) {
  if (!Array.isArray(db.comptesAttributions)) db.comptesAttributions = [];
  const x = s || {}; const p = pcPartenaire(db, x.partenaireId); if (!p) return fail('Choisissez le client.', { champ: 'partenaireId' });
  const cible = { kind: x.kind === 'fini' ? 'fini' : 'lot', id: String(x.id || '') }; const e = pcEtat(db, R, cible);
  if (!e) return fail('Choisissez le lot ou le lot fini.', { champ: 'cible' });
  // 0.138.0-alpha.1 : part du lot (volume, ou flacons d'un lot fini) ; vide = tout le lot
  const partV = String(x.volL == null ? '' : x.volL).trim(); const partN = String(x.nb == null ? '' : x.nb).trim(); let part = null;
  if (partN && cible.kind === 'fini') { if (!/^\d+$/.test(partN.replace(/\s/g, '')) || !(num(partN) > 0)) return fail('Nombre de flacons attribués : nombre entier positif.', { champ: 'part' }); if (num(partN) > num(e.nb)) return fail(`Le lot ${e.code} n’a que ${fmt(e.nb)} flacon(s).`, { champ: 'part' }); part = { nb: num(partN), volL: pcRond(e.nb > 0 ? e.volL * num(partN) / e.nb : 0) }; }
  else if (partV) { if (!hasNum(partV) || !(num(partV) > 0)) return fail('Volume attribué : nombre positif (litres).', { champ: 'part' }); if (num(partV) > e.volL + PC_TOLERANCE_L) return fail(`Le lot ${e.code} ne contient que ${fmtL(e.volL)}.`, { champ: 'part' }); part = num(partV) >= e.volL - PC_TOLERANCE_L ? null : { volL: pcRond(partV), nb: 0 }; }
  const deja = pcAttributionsCible(db, cible.kind, cible.id); const entier = deja.find((a) => !a.part);
  if (entier) return fail(entier.partenaireId === p.id ? `Le lot ${e.code} est déjà attribué à ce client.` : `Le lot ${e.code} est déjà attribué à ${(pcPartenaire(db, entier.partenaireId) || {}).nom || '?'} : retirez d’abord cette attribution.`, { champ: 'cible' });
  if (deja.length && !part) return fail(`Une partie du lot ${e.code} est déjà attribuée (${deja.map((a) => (pcPartenaire(db, a.partenaireId) || {}).nom || '?').join(', ')}) : attribuez seulement une part.`, { champ: 'part' });
  if (part) { const pris = sum(deja, (a) => pcPart(a)); const f = e.volL > 0.005 ? part.volL / e.volL : 0; if (pris + f > 1 + 1e-6) return fail(`Il ne reste que ${fmtL(Math.max(0, e.volL * (1 - pris)))} du lot ${e.code} à attribuer.`, { champ: 'part' }); }
  if (db.comptesAttributions.length >= PC_ATTR_MAX) return fail(`Au plus ${PC_ATTR_MAX} attributions.`);
  const date = isoValide(x.date) ? x.date : (maintenant || new Date().toISOString()).slice(0, 10);
  const a = { id: nid(db, 'pca'), partenaireId: p.id, cible, depuis: date, cle: e.cle, volL: part ? part.volL : e.volL, nb: part ? part.nb : e.nb, ignores: [], par: uid || '', le: maintenant || new Date().toISOString() };
  if (part) { a.part = true; a.lotVolL = e.volL; }
  if (x.lie) a.lie = x.lie;
  const notes = String(x.notes || '').trim().slice(0, 300); if (notes) a.notes = notes;
  db.comptesAttributions.push(a); return okr({ id: a.id });
}
function pcAttributionRetirer(db, id) { const n = (db.comptesAttributions || []).length; db.comptesAttributions = (db.comptesAttributions || []).filter((a) => !(a && a.id === id)); return n === db.comptesAttributions.length ? fail('Attribution introuvable.') : okr(); }
const pcAttributionsDe = (db, pid) => pcAttributions(db).filter((a) => a.partenaireId === pid);

/* ---------- propositions : un lot attribué a changé de nature, ou son vin est passé dans un autre lot ---------- */
// lots créés par une opération à partir du vin d'un lot : [{ op, cible, volL }]
function pcSuites(db, R, lotId, depuis) {
  const out = [];
  (db.ops || []).forEach((o) => {
    if (!o || !o.date || (depuis && o.date < depuis)) return;
    if (o.type === 'degorgement' && o.sourceLotId === lotId && opFiniId(o)) { const vb = num(o.volBouteilleL) || num(o.format && (tirageFormat(o.format) || {}).L) || DRM_BOUTEILLE_L; out.push({ op: o, cible: { kind: 'fini', id: opFiniId(o) }, volL: pcRond(num(o.nb) * vb), nb: num(o.nb) }); return; }
    const pr = (R && R.prises && R.prises[o.id]) || []; const v = sum(pr.filter((x) => x.lotId === lotId), (x) => x.vol); if (!(v > 0.005)) return;
    const c = opCreates(o); const cible = o.type === 'tirage' && estMise(o) && o.lotFiniId ? { kind: 'fini', id: o.lotFiniId } : c.lots[0] && c.lots[0] !== lotId ? { kind: 'lot', id: c.lots[0] } : null;
    if (cible) out.push({ op: o, cible, volL: pcRond(v), nb: 0 });
  });
  return out;
}
function pcPropositions(db, R) {
  const out = [];
  pcAttributions(db).forEach((a) => {
    const ign = new Set(a.ignores || []); const e = pcEtat(db, R, a.cible); const nom = (pcPartenaire(db, a.partenaireId) || {}).nom || '';
    const solde = pcSolde(db, a.partenaireId, a.cle); const de = { cle: a.cle, cat: pcCatDeCle(a.cle) };
    // 1. même lot, nature (ou catégorie) changée
    if (e && (e.volL > 0.005 || e.nb > 0) && e.cle !== a.cle) {
      const k = `${a.id}|cat|${e.cle}`; if (!ign.has(k)) {
        const fp = pcPart(a); const volL = pcRond(Math.min(num(a.volL) || e.volL * fp, Math.max(0, solde))); const ratio = (num(a.volL) > 0 ? volL / num(a.volL) : 1) * fp; // 0.138.0-alpha.1 : part du lot
        // date : dernière opération du lot depuis l'attribution qui change sa nature (stade, tirage), sinon le jour de la validation
        const dOp = (db.ops || []).filter((o) => o && o.date >= a.depuis && (o.lotId === a.cible.id || (o.type === 'tirage' && o.lotId === a.cible.id)) && (o.type === 'etape' || o.type === 'tirage')).map((o) => o.date).sort().pop() || '';
        out.push({ cle: k, attributionId: a.id, partenaireId: a.partenaireId, type: 'conversion', de, vers: { cle: e.cle, cat: e.cat, cible: a.cible, code: e.code }, volL, versVolL: pcRond(e.volL * ratio), versNb: Math.round(e.nb * ratio), date: dOp, nom, code: e.code });
      }
      return;
    }
    // 2. lot vidé : son vin est passé dans d'autres lots
    if (a.cible.kind !== 'lot' || (e && (e.volL > 0.005 || e.nb > 0))) return;
    pcSuites(db, R, a.cible.id, a.depuis).forEach((s) => {
      const k = `${a.id}|suite|${s.op.id}`; if (ign.has(k)) return; const e2 = pcEtat(db, R, s.cible); if (!e2) return;
      const code0 = (pcEtat(db, R, a.cible) || {}).code || '';
      const fp = pcPart(a); const sv = pcRond(s.volL * fp); const sn = Math.round(num(s.nb) * fp); // 0.138.0-alpha.1 : part du lot
      if (e2.cle === a.cle) out.push({ cle: k, attributionId: a.id, partenaireId: a.partenaireId, type: 'suivre', de, vers: { cle: e2.cle, cat: e2.cat, cible: s.cible, code: e2.code }, volL: sv, versVolL: sv, versNb: sn, date: s.op.date, nom, code: code0, part: fp < 1 });
      else out.push({ cle: k, attributionId: a.id, partenaireId: a.partenaireId, type: 'conversion', de, vers: { cle: e2.cle, cat: e2.cat, cible: s.cible, code: e2.code }, volL: pcRond(Math.min(sv, Math.max(0, solde))), versVolL: sv, versNb: sn, date: s.op.date, nom, code: code0, part: fp < 1 });
    });
  });
  return out;
}
const pcPropositionTexte = (db, p) => (p.type === 'suivre'
  ? `Le vin du lot ${p.code} attribué à ${p.nom} est passé dans le lot ${p.vers.code} (même catégorie) : attribuer aussi ce lot ?`
  : `Le lot ${p.code} attribué à ${p.nom} est passé de « ${pcCatTexte(db, p.de.cat)} » à « ${pcCatTexte(db, p.vers.cat)} »${p.vers.code && p.vers.code !== p.code ? ` (lot ${p.vers.code})` : ''} : reporter ${fmtL(p.volL)} de son compte en ${fmtL(p.versVolL)} ?`);
// motif gardé avec le mouvement (donnée) : lot et catégories
const pcPropositionMotif = (db, p) => `Lot ${p.code}${p.vers.code && p.vers.code !== p.code ? ` → lot ${p.vers.code}` : ''} : ${pcCatTexte(db, p.de.cat)} → ${pcCatTexte(db, p.vers.cat)}`;
// validation : mouvement « changement de catégorie » (sauf « suivre »), attribution reportée sur la nouvelle catégorie ou le nouveau lot
function pcPropositionValider(db, R, cle, date, uid, maintenant) {
  const p = pcPropositions(db, R).find((x) => x.cle === cle); if (!p) return fail('Cette proposition n’est plus d’actualité.');
  const a = pcAttributions(db).find((x) => x.id === p.attributionId); const d = isoValide(date) ? date : p.date || (maintenant || new Date().toISOString()).slice(0, 10);
  if (p.type === 'conversion' && p.volL > 0.005) {
    const r = pcMouvSave(db, { date: d, partenaireId: p.partenaireId, type: 'conversion', cat: p.de.cat, volL: p.volL, versCat: p.vers.cat, versVolL: p.versVolL, ...(p.vers.cat.nature === 'flacons' && p.versNb ? { versNb: p.versNb } : {}), lotIds: [p.vers.cible.id], motif: pcPropositionMotif(db, p) }, null, uid, maintenant);
    if (!r.ok) return r;
  }
  if (p.vers.cible.kind === a.cible.kind && p.vers.cible.id === a.cible.id) { a.cle = p.vers.cle; const e = pcEtat(db, R, a.cible); const fp = pcPart(a); a.volL = e ? pcRond(e.volL * fp) : p.versVolL; a.nb = e ? Math.round(e.nb * fp) : 0; if (a.part && e) a.lotVolL = e.volL; a.ignores = []; }
  else {
    a.ignores = uniq([...(a.ignores || []), cle]);
    const deja = pcAttributionsCible(db, p.vers.cible.kind, p.vers.cible.id).find((x) => x.partenaireId === p.partenaireId);
    if (!deja) { const e2 = pcEtat(db, R, p.vers.cible); const part = p.part && e2 && p.versVolL < e2.volL - PC_TOLERANCE_L ? { volL: p.versVolL } : {}; const r2 = pcAttribuer(db, R, { partenaireId: p.partenaireId, kind: p.vers.cible.kind, id: p.vers.cible.id, date: d, ...part }, uid, maintenant); if (!r2.ok) return r2; }
  }
  return okr({ type: p.type });
}
function pcPropositionIgnorer(db, R, cle) {
  const p = pcPropositions(db, R).find((x) => x.cle === cle); if (!p) return fail('Cette proposition n’est plus d’actualité.');
  const a = pcAttributions(db).find((x) => x.id === p.attributionId); a.ignores = uniq([...(a.ignores || []), cle]); return okr();
}

/* ---------- contrôle par catégorie : stock de la cave et comptes des clients ---------- */
function pcControle(db, R, date) {
  const vendus = typeof pcFinisVendus === 'function' ? pcFinisVendus(db, R, date) : {}; // 0.138.0-alpha.1 : ventes saisies dans la DRM déduites
  const stock = pcStockPhysique(db, R, vendus); const C = pcComptes(db, { date }); const cles = new Set(Object.keys(stock));
  const clients = {}; Object.keys(C).forEach((pid) => Object.values(C[pid]).forEach((s) => { if (Math.abs(s.volL) < 0.005 && !s.nb) return; cles.add(s.cle); (clients[s.cle] = clients[s.cle] || []).push({ partenaireId: pid, volL: s.volL, nb: s.nb }); }));
  const lignes = [...cles].filter((k) => clients[k]).map((k) => {
    const st = stock[k] || { volL: 0, nb: 0, cibles: [] }; const cl = clients[k] || []; const comptes = pcRond(sum(cl, (x) => x.volL));
    const ecart = pcRond(st.volL - comptes); return { cle: k, cat: pcCatDeCle(k), stockL: st.volL, stockNb: st.nb, comptesL: comptes, clients: cl, votreL: Math.max(0, ecart), ecartL: ecart < -PC_TOLERANCE_L ? -ecart : 0, cibles: st.cibles };
  }).sort((a, b) => (b.ecartL - a.ecartL) || a.cle.localeCompare(b.cle));
  // lots attribués qui ne couvrent pas le compte du client dans une catégorie où il a des lots attribués
  const couverture = [];
  pcClients(db).forEach((p) => { const A = pcAttributionsDe(db, p.id); if (!A.length) return; const par = {}; A.forEach((a) => { const e = pcAttribueEtat(a, pcEtat(db, R, a.cible, vendus)); if (e) par[e.cle] = pcRond((par[e.cle] || 0) + e.volL); });
    Object.values((C[p.id]) || {}).forEach((s) => { if (par[s.cle] !== undefined && s.volL > PC_TOLERANCE_L && num(par[s.cle]) < s.volL - PC_TOLERANCE_L) couverture.push({ partenaireId: p.id, cle: s.cle, cat: s.cat, compteL: s.volL, attribuesL: num(par[s.cle]) }); }); });
  return { lignes, ecarts: lignes.filter((l) => l.ecartL > 0), couverture, vendus };
}

/* ---------- relevé d'un client sur une période ---------- */
function pcReleve(db, R, pid, du, au) {
  const p = pcPartenaire(db, pid); if (!p) return null;
  const D = isoValide(au) ? au : todayISO(); const veille = isoValide(du) ? addDays(du, -1) : '';
  const ouv = veille ? pcComptes(db, { partenaireId: pid, date: veille })[pid] || {} : {}; const clo = pcComptes(db, { partenaireId: pid, date: D })[pid] || {};
  const mouv = pcMouvements(db).filter((m) => m.partenaireId === pid && (!du || m.date >= du) && m.date <= D).sort(pcMouvTri);
  const cles = uniq([...Object.keys(ouv), ...Object.keys(clo), ...mouv.flatMap((m) => pcEffets(m).map((e) => e.cle))]);
  const categories = cles.map((k) => ({ cle: k, cat: pcCatDeCle(k), ouverture: ouv[k] ? ouv[k].volL : 0, cloture: clo[k] ? clo[k].volL : 0, nbCloture: clo[k] ? clo[k].nb : 0,
    mouvements: mouv.filter((m) => pcEffets(m).some((e) => e.cle === k)).map((m) => ({ m, volL: pcRond(sum(pcEffets(m).filter((e) => e.cle === k), (e) => e.volL)), nb: sum(pcEffets(m).filter((e) => e.cle === k), (e) => e.nb) })),
    perte: pcPerteDue(db, pid, k, D) })).filter((c) => Math.abs(c.ouverture) > 0.005 || Math.abs(c.cloture) > 0.005 || c.mouvements.length);
  // lots attribués : opérations et intrants de la période
  const A = pcAttributionsDe(db, pid); const lotIds = new Set(A.filter((a) => a.cible.kind === 'lot').map((a) => a.cible.id)); const finiIds = new Set(A.filter((a) => a.cible.kind === 'fini').map((a) => a.cible.id));
  const operations = (db.ops || []).filter((o) => o && o.date && (!du || o.date >= du) && o.date <= D && (opLots(o, R).some((l) => lotIds.has(l)) || (opFiniId(o) && finiIds.has(opFiniId(o))) || (o.finiId && finiIds.has(o.finiId)))).sort(byDate);
  const intrants = ((R && R.apps) || []).filter((x) => x && x.date && (!du || x.date >= du) && x.date <= D && ((x.lotId && lotIds.has(x.lotId)) || (x.finiId && finiIds.has(x.finiId))));
  const attribues = A.map((a) => ({ a, e: pcAttribueEtat(a, pcEtat(db, R, a.cible)), lot: pcEtat(db, R, a.cible) })); // 0.138.0-alpha.1 : part du lot
  return { partenaire: p, du: du || '', au: D, categories, operations, intrants, attribues, taux: pcTaux(db, pid), mention: PC_MENTION };
}

/* ---------- DRM vue par client (période de la DRM) ---------- */
function pcDrmVue(db, d1, d2) {
  return pcClients(db).map((p) => {
    const veille = addDays(d1, -1); const ouv = pcComptes(db, { partenaireId: p.id, date: veille })[p.id] || {}; const clo = pcComptes(db, { partenaireId: p.id, date: d2 })[p.id] || {};
    const mouv = pcMouvements(db).filter((m) => m.partenaireId === p.id && m.date >= d1 && m.date <= d2);
    const par = {}; const ligne = (k) => par[k] || (par[k] = { cle: k, cat: pcCatDeCle(k), ouverture: ouv[k] ? ouv[k].volL : 0, entrees: 0, sorties: 0, cloture: clo[k] ? clo[k].volL : 0 });
    Object.keys(ouv).forEach(ligne); Object.keys(clo).forEach(ligne);
    mouv.forEach((m) => pcEffets(m).forEach((e) => { const l = ligne(e.cle); if (e.volL > 0) l.entrees = pcRond(l.entrees + e.volL); else l.sorties = pcRond(l.sorties - e.volL); }));
    const lignes = Object.values(par).filter((l) => Math.abs(l.ouverture) > 0.005 || Math.abs(l.cloture) > 0.005 || l.entrees || l.sorties);
    return { partenaire: p, lignes, ouverture: pcRond(sum(lignes, (l) => l.ouverture)), entrees: pcRond(sum(lignes, (l) => l.entrees)), sorties: pcRond(sum(lignes, (l) => l.sorties)), cloture: pcRond(sum(lignes, (l) => l.cloture)) };
  }).filter((x) => x.lignes.length);
}

/* ---------- formulaire de fin de tirage de l'AIDAC : tirage à façon pour un client ---------- */
// client dont viennent les lots des tirages déclarés (lot de tirage ou lots de la mixtion attribués à un même client) : null sinon
function pcFaconPropose(db, R, opIds) {
  const pids = new Set(); let tous = true;
  (opIds || []).forEach((id) => { const o = (db.ops || []).find((x) => x.id === id); if (!o) return; const lots = [o.lotId, ...((R && R.prises && R.prises[o.id]) || []).map((x) => x.lotId)].filter(Boolean);
    // une part de lot attribuée compte aussi
    const a = lots.map((l) => pcAttributionDe(db, 'lot', l)).find(Boolean); if (a) pids.add(a.partenaireId); else tous = false; });
  if (pids.size !== 1 || !tous) return null; const p = pcPartenaire(db, [...pids][0]); return p ? { partenaireId: p.id, nom: p.nom, facon: pcCompteDe(p).facon || partenaireFacon(p), proprietaire: pcProprietaireTexte(p) } : null;
}
const pcProprietaireTexte = (p) => [p && p.nom, p && p.commune].filter((x) => x && String(x).trim()).join(', ');
