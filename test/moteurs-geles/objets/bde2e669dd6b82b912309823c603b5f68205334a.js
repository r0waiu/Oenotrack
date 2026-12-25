/* Œnotrack 0.193.0-alpha.1 — travail à façon : dossiers entre vous et un partenaire, dans les deux sens. Document EXPÉRIMENTAL
   (`travailFacon` de DOCS_EXPERIMENTAUX, 16yb) : désactivé par défaut. Produits, quantités, dates, titres et pertes seulement : ni tarif,
   ni montant, ni facture (consigne de l'exploitation du 24/12/2026).
     db.dossiersFacon [{ id, numero (TF-AAAA-NN), sens: prestataire (un prestataire travaille pour vous) | client (vous travaillez pour un
       client), partenaireId, prestations [ids], prestationTexte?, date (envoi), retourPrevu?, lignes [{ id, lotId?, designation, kg?, volL?,
       nb?, attenduL?, attenduNb? }], pertesA: prestataire | donneur | '', pertesPct?, pertesTexte?, aller [{ kind: op | hab, id }],
       retour [idem], retours [{ id, date, volL?, nb?, notes? }] (retours notés sans saisie dans le journal), titreIds [ids],
       titreRecu { numero, date }, mention? (absente = « travail à façon », '' = aucune), poste? (poste de la DRM), solde? { le, par, date,
       pertesL, motif }, notes, par, le, maj, majPar }]
     settings.travailFacon { drm: true | false, client: inchange | temporaires, postes { [prestation]: poste }, par, le }
   Une opération, une mise en carton ou un titre n'est JAMAIS modifié par un dossier : le lien est gardé du côté du dossier. L'état, les
   quantités envoyées et revenues et les lignes de la DRM sont recalculés, jamais gardés.
   Textes relevés le 18/12/2026 (docs/etude-partenaires, relevé A) :
     - circulaire de la douane du 19/02/2018, fiche 2 (lue, maintien à vérifier) : le travailleur à façon traite la marchandise et la RENVOIE au
       donneur d'ordre ; à l'aller le donneur d'ordre émet un DAE vers le n° d'accise du prestataire, avec la mention « travail à façon » en
       case 16f et la nomenclature d'avant façonnage ; au retour (solution à privilégier) le prestataire émet un nouveau DAE avec la
       nomenclature d'après façonnage ; les pertes constatées lors du façonnage sont supportées par le travailleur à façon ;
     - documentation fonctionnelle du DTI+ viti v17 du 22/10/2025, § 3.7.1, 3.7.2.1 et 3.11 : « mouvements-temporaires » en entrée (après les
       achats) et en sortie sans paiement des droits (après la consommation familiale), avec embouteillage, relogement, travail-a-facon et
       distillation-a-facon ; « retour obligatoire à la propriété ».
   NON établi par un texte lu (dit à l'écran, jamais inventé) : la rubrique de la DRM du prestataire à l'entrée puis au renvoi du vin d'un
   client (inchangée par défaut) ; la rubrique où solder la perte du donneur d'ordre ; la mention à porter sur un MVV ; la mention du titre retour. */
const TF_DOC = 'travailFacon';
const TF_MENTION = 'travail à façon';
const TF_AVERT = 'Suivi préparatoire et expérimental : il ne remplace ni la comptabilité matières ni les titres de mouvement. À vérifier avec votre service des douanes avant tout usage.';
const TF_SENS = [
  { id: 'prestataire', label: 'Un prestataire travaille pour vous', aide: 'Votre vin part chez lui, puis revient.' },
  { id: 'client', label: 'Vous travaillez pour un client', aide: 'Le vin du client vient chez vous, puis repart chez lui.' },
];
// postes « mouvements temporaires » de la DRM : [clé, libellé, balise du fichier]
const TF_POSTES = DRM_TEMPORAIRES.map(([k, l, b]) => [k, l[0].toUpperCase() + l.slice(1), b]);
const TF_CLES = TF_POSTES.map((p) => p[0]);
const TF_AUCUN = 'aucun';
const TF_PRESTATIONS = [
  { id: 'pressurage', label: 'Pressurage', poste: 'tfFac' }, { id: 'vinification', label: 'Vinification', poste: 'tfFac' }, { id: 'traitement', label: 'Filtration, stabilisation, autre traitement', poste: 'tfFac' },
  { id: 'elevage', label: 'Élevage', poste: 'tfFac' }, { id: 'tirage', label: 'Tirage', poste: 'tfFac' }, { id: 'remuage', label: 'Remuage', poste: 'tfFac' }, { id: 'degorgement', label: 'Dégorgement', poste: 'tfFac' },
  { id: 'habillage', label: 'Habillage, mise en carton', poste: 'tfFac' }, { id: 'mise', label: 'Mise en flacons', poste: 'tfEmb' }, { id: 'distillation', label: 'Distillation', poste: 'tfDis' },
  { id: 'relogement', label: 'Stockage, relogement', poste: 'tfRel' }, { id: 'autre', label: 'Autre prestation', poste: 'tfFac' },
];
const TF_PERTES = [{ id: 'prestataire', label: 'Le prestataire' }, { id: 'donneur', label: 'Le propriétaire du vin' }, { id: '', label: 'Non précisé' }];
const TF_ETATS = { attente: ['En attente de retour', 'info'], partiel: ['Retour partiel', 'warn'], complet: ['Retour complet, à solder', 'ok'], retard: ['Retour en retard', 'bad'], solde: ['Soldé', ''] };
const TF_MAX = 3000; const TF_LIGNES_MAX = 30; const TF_RETOURS_MAX = 60; const TF_REFS_MAX = 80; const TF_TOL_L = 0.5; const TF_PROCHE_JOURS = 15;

const tfActif = (db) => typeof docExpActif === 'function' && !!docExpDef(TF_DOC) && docExpActif(db, TF_DOC);
const tfDossiers = (db) => (Array.isArray(db && db.dossiersFacon) ? db.dossiersFacon.filter((d) => d && d.id) : []);
const tfDe = (db, id) => tfDossiers(db).find((d) => d.id === id) || null;
const tfPartenaire = (db, d) => ((db && db.apporteurs) || []).find((a) => a && a.id === (d && d.partenaireId)) || null;
const tfPrestationDef = (id) => TF_PRESTATIONS.find((p) => p.id === id) || null;
const tfPrestationsLabels = (d) => ((d && d.prestations) || []).map((id) => (tfPrestationDef(id) || {}).label || id);
const tfTxt = (v, n) => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const tfR2 = (v) => Math.round(num(v) * 100) / 100;

/* ---------- réglage commun (droit d'écriture des paramètres) ---------- */
function tfReglage(db) {
  const s = (db && db.settings && db.settings.travailFacon) || {}; const p = s.postes && typeof s.postes === 'object' ? s.postes : {}; const postes = {};
  TF_PRESTATIONS.forEach((x) => { postes[x.id] = TF_CLES.includes(p[x.id]) || p[x.id] === TF_AUCUN ? p[x.id] : x.poste; });
  return { drm: s.drm === true, client: s.client === 'temporaires' ? 'temporaires' : 'inchange', postes };
}
function tfReglageSet(db, patch, uid, maintenant) {
  const p = patch || {}; const av = (db.settings && db.settings.travailFacon) || {}; const n = { ...av };
  if ('drm' in p) n.drm = !!p.drm;
  if ('client' in p) { if (!['inchange', 'temporaires'].includes(p.client)) return fail('Choix inconnu.', { champ: 'client' }); n.client = p.client; }
  if (p.postes && typeof p.postes === 'object') {
    const q = { ...(av.postes || {}) };
    for (const k of Object.keys(p.postes)) { const def = tfPrestationDef(k); if (!def || !(TF_CLES.includes(p.postes[k]) || p.postes[k] === TF_AUCUN)) return fail('Poste de la DRM inconnu.', { champ: `postes.${k}` }); if (p.postes[k] === def.poste) delete q[k]; else q[k] = p.postes[k]; }
    n.postes = q;
  }
  if (!db.settings) db.settings = {};
  db.settings.travailFacon = { ...n, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
// poste retenu pour un dossier : le sien, sinon celui de sa première prestation
const tfPoste = (db, d) => (d && (TF_CLES.includes(d.poste) || d.poste === TF_AUCUN) ? d.poste : tfReglage(db).postes[((d && d.prestations) || [])[0]] || 'tfFac');

/* ---------- dossier ---------- */
function tfNumeroSuivant(db, date) {
  const a = String(date || todayISO()).slice(0, 4); const re = new RegExp(`^TF-${a}-(\\d+)$`, 'i'); let m = 0;
  tfDossiers(db).forEach((d) => { const x = re.exec(String(d.numero || '')); if (x) m = Math.max(m, Number(x[1])); });
  return `TF-${a}-${String(m + 1).padStart(2, '0')}`;
}
// une quantité facultative : null (vide), nombre ≥ 0, ou NaN (illisible)
const tfQte = (v) => { if (v === undefined || v === null || String(v).trim() === '') return null; if (!hasNum(v)) return NaN; const n = num(v); return n >= 0 && n <= 1e9 ? n : NaN; };
function tfLigneNorm(db, x, i) {
  const l = { id: tfTxt(x.id, 12) || `l${i + 1}`, designation: tfTxt(x.designation, 200) }; if (x.lotId) l.lotId = String(x.lotId);
  if (l.lotId && !(db.lots || []).some((y) => y && y.id === l.lotId)) return { msg: 'Lot introuvable.', champ: `lignes.${i}.lotId` };
  if (!l.lotId && !l.designation) return { msg: 'Choisissez un lot ou décrivez le produit.', champ: `lignes.${i}.designation` };
  for (const [k, lib] of [['kg', 'Poids'], ['volL', 'Volume envoyé'], ['nb', 'Flacons envoyés'], ['attenduL', 'Volume attendu'], ['attenduNb', 'Flacons attendus']]) {
    const v = tfQte(x[k]); if (Number.isNaN(v)) return { msg: `${lib} : nombre invalide.`, champ: `lignes.${i}.${k}` };
    if (v !== null && v > 0) { if ((k === 'nb' || k === 'attenduNb') && Math.round(v) !== v) return { msg: `${lib} : un nombre entier.`, champ: `lignes.${i}.${k}` }; l[k] = v; }
  }
  if (!(l.kg > 0) && !(l.volL > 0) && !(l.nb > 0)) return { msg: 'Indiquez la quantité envoyée : poids, volume ou nombre de flacons.', champ: `lignes.${i}.volL` };
  return { ligne: l };
}
function tfControle(db, s, old) {
  if (!TF_SENS.some((x) => x.id === s.sens)) return { msg: 'Choisissez qui travaille pour qui.', champ: 'sens' };
  if (!(db.apporteurs || []).some((a) => a && a.id === s.partenaireId)) return { msg: 'Choisissez le partenaire.', champ: 'partenaireId' };
  const P = uniq(Array.isArray(s.prestations) ? s.prestations : []).filter(tfPrestationDef); if (!P.length) return { msg: 'Choisissez au moins une prestation.', champ: 'prestations' };
  if (!isoValide(s.date)) return { msg: 'Indiquez la date de l’envoi.', champ: 'date' };
  if (s.retourPrevu && !isoValide(s.retourPrevu)) return { msg: 'Date de retour prévue invalide.', champ: 'retourPrevu' };
  if (s.retourPrevu && s.retourPrevu < s.date) return { msg: 'Le retour ne peut pas être prévu avant l’envoi.', champ: 'retourPrevu' };
  const L = (Array.isArray(s.lignes) ? s.lignes : []).filter((x) => x && typeof x === 'object'); if (!L.length) return { msg: 'Ajoutez au moins un produit envoyé.', champ: 'lignes' };
  if (L.length > TF_LIGNES_MAX) return { msg: `Un dossier porte au plus ${TF_LIGNES_MAX} produits.`, champ: 'lignes' };
  const lignes = []; const ids = new Set();
  for (let i = 0; i < L.length; i += 1) { const r = tfLigneNorm(db, L[i], i); if (r.msg) return r; while (ids.has(r.ligne.id)) r.ligne.id = `l${ids.size + 1}${i}`; ids.add(r.ligne.id); lignes.push(r.ligne); }
  const pct = tfQte(s.pertesPct); if (Number.isNaN(pct) || pct > 100) return { msg: 'Pertes admises : un pourcentage entre 0 et 100.', champ: 'pertesPct' };
  if (!TF_PERTES.some((x) => x.id === (s.pertesA || ''))) return { msg: 'Choix inconnu.', champ: 'pertesA' };
  const numero = tfTxt(s.numero, 30) || (old && old.numero) || tfNumeroSuivant(db, s.date);
  if (tfDossiers(db).some((d) => (!old || d.id !== old.id) && norm(d.numero) === norm(numero))) return { msg: `Le n° « ${numero} » est déjà pris par un autre dossier.`, champ: 'numero' };
  const t = s.titreRecu || {}; if (t.date && !isoValide(t.date)) return { msg: 'Date du titre reçu invalide.', champ: 'titreRecu.date' };
  const poste = s.poste || ''; if (poste && !TF_CLES.includes(poste) && poste !== TF_AUCUN) return { msg: 'Poste de la DRM inconnu.', champ: 'poste' };
  return { d: { numero, sens: s.sens, partenaireId: s.partenaireId, prestations: P, prestationTexte: tfTxt(s.prestationTexte, 120), date: s.date, retourPrevu: s.retourPrevu || '', lignes, pertesA: s.pertesA || '', pertesPct: pct, pertesTexte: tfTxt(s.pertesTexte, 200),
    titreRecu: { numero: tfTxt(t.numero, 40), date: t.date || '' }, poste, notes: String(s.notes || '').trim().slice(0, 1000) } };
}
function tfSave(db, s, id, uid, maintenant) {
  const old = id ? tfDe(db, id) : null; if (id && !old) return fail('Dossier introuvable.'); if (old && old.solde) return fail('Ce dossier est soldé : rouvrez-le pour le modifier.');
  if (!id && tfDossiers(db).length >= TF_MAX) return fail(`Au plus ${TF_MAX} dossiers.`);
  const c = tfControle(db, s || {}, old); if (c.msg) return fail(c.msg, { champ: c.champ });
  if (old && old.sens !== c.d.sens && ((old.aller || []).length || (old.retour || []).length)) return fail('Des saisies sont reliées à ce dossier : déliez-les avant de changer le sens.', { champ: 'sens' });
  const le = maintenant || new Date().toISOString(); const m = 'mention' in (s || {}) ? { mention: tfTxt(s.mention, 120) } : {};
  if (old) {
    const L = c.d.lignes.map((l) => ({ ...((old.lignes || []).find((x) => x && x.id === l.id) || {}), kg: undefined, volL: undefined, nb: undefined, attenduL: undefined, attenduNb: undefined, lotId: undefined, ...l })).map((l) => { Object.keys(l).forEach((k) => { if (l[k] === undefined) delete l[k]; }); return l; });
    Object.assign(old, c.d, m, { lignes: L, maj: le, majPar: uid || '' }); return okr({ id: old.id, numero: old.numero });
  }
  if (!Array.isArray(db.dossiersFacon)) db.dossiersFacon = []; const nid1 = nid(db, 'tf');
  db.dossiersFacon.push({ id: nid1, ...c.d, ...m, aller: [], retour: [], retours: [], titreIds: [], par: uid || '', le }); return okr({ id: nid1, numero: c.d.numero });
}
function tfDelete(db, id) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (d.solde) return fail('Ce dossier est soldé : rouvrez-le avant de le supprimer.');
  db.dossiersFacon = db.dossiersFacon.filter((x) => !x || x.id !== id); return okr();
}

/* ---------- saisies reliées (jamais modifiées) ---------- */
// ce que fait la jambe d'un dossier chez vous : le vin sort ou entre
const tfJambe = (sens, leg) => ((sens === 'prestataire') === (leg === 'aller') ? 'sortie' : 'entree');
const TF_SORTIES_EXCLUES = ['echantillon', 'perte', 'destruction', 'consommation_interne'];
function tfRefPossible(sens, leg, kind, x) {
  if (!x) return false; const j = tfJambe(sens, leg);
  if (kind === 'hab') return j === 'sortie' && x.type === 'carton';
  if (j === 'sortie') return (x.type === 'sortie' && !TF_SORTIES_EXCLUES.includes(x.sousType || '')) || (x.type === 'casse' && !!x.sortie && x.sortie.nature === 'vente');
  return (x.type === 'reprise' && !estRemise(x) && !x.lie) || x.type === 'entree_mout' || (x.type === 'apport' && !peseeRefusee(x) && !estVenteRaisins(x));
}
const tfRefSrc = (db, kind, id) => (kind === 'hab' ? (db.habillages || []) : (db.ops || [])).find((x) => x && x.id === id) || null;
const tfRefs = (db, d, leg) => (Array.isArray(d && d[leg]) ? d[leg] : []).filter((r) => r && r.id).map((r) => ({ kind: r.kind === 'hab' ? 'hab' : 'op', id: r.id, src: tfRefSrc(db, r.kind, r.id) }));
const tfDossierDeRef = (db, kind, id) => tfDossiers(db).find((d) => ['aller', 'retour'].some((leg) => (Array.isArray(d[leg]) ? d[leg] : []).some((r) => r && r.id === id && (r.kind === 'hab') === (kind === 'hab')))) || null;
function tfRefQuantite(db, R, kind, x) {
  if (!x) return { volL: 0, nb: 0, kg: 0 };
  if (kind === 'hab') { const f = habillageFini(db, x); const E = habExpeditions(x); const nb = E.length ? sum(E, (e) => num(e.nb)) : num(x.nb); return { volL: tfR2(nb * (num(f && f.volBouteilleL) || 0.75)), nb, kg: 0 }; }
  if (x.type === 'apport') return { volL: 0, nb: 0, kg: num(x.kg) };
  if (x.type === 'entree_mout') return { volL: tfR2(sum(moutLots(x), (l) => num(l.vol))), nb: 0, kg: 0 };
  if (x.type === 'casse') { const nb = num(x.nb); const f = x.finiId ? (db.lotsFinis || []).find((y) => y && y.id === x.finiId) : null; const t = R && R.tir ? R.tir[x.sourceLotId || x.lotId] : null; return { volL: tfR2(nb * (f ? finiVolFormat(f, x.format) : tirFormatL(t, x.format))), nb, kg: 0 }; }
  if (x.type === 'reprise') { if (Array.isArray(x.flacons) && x.flacons.length) { const F = receptionFlacons(x); return { volL: tfR2(receptionVolL(F)), nb: receptionNb(F), kg: 0 }; } const nb = num(x.nbBouteilles); return nb > 0 ? { volL: tfR2(nb * 0.75), nb, kg: 0 } : { volL: num(x.volL), nb: 0, kg: 0 }; }
  return { volL: num(x.volL), nb: 0, kg: 0 };
}
const tfRefDate = (r) => String((r.src && r.src.date) || '');
function tfRelier(db, id, leg, kind, refId) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (d.solde) return fail('Ce dossier est soldé : rouvrez-le pour le modifier.'); if (!['aller', 'retour'].includes(leg)) return fail('Choix inconnu.');
  const k = kind === 'hab' ? 'hab' : 'op'; const x = tfRefSrc(db, k, refId); if (!x) return fail('Saisie introuvable.');
  const autre = tfDossierDeRef(db, k, refId); if (autre) return fail(autre.id === id ? 'Cette saisie est déjà reliée à ce dossier.' : `Cette saisie est déjà reliée au dossier ${autre.numero}.`);
  if (!tfRefPossible(d.sens, leg, k, x)) return fail(tfJambe(d.sens, leg) === 'sortie' ? 'Reliez ici une expédition, une sortie de flacons ou une mise en carton.' : 'Reliez ici une réception de vin ou de moûts, ou une pesée.');
  if (!Array.isArray(d[leg])) d[leg] = []; if (d[leg].length >= TF_REFS_MAX) return fail(`Au plus ${TF_REFS_MAX} saisies.`); d[leg].push({ kind: k, id: refId }); return okr();
}
function tfDelier(db, id, leg, kind, refId) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (d.solde) return fail('Ce dossier est soldé : rouvrez-le pour le modifier.');
  const n = (d[leg] || []).length; d[leg] = (d[leg] || []).filter((r) => !(r && r.id === refId && (r.kind === 'hab') === (kind === 'hab'))); return d[leg].length === n ? fail('Saisie introuvable.') : okr();
}
// saisies proposées : du bon genre, reliées à aucun dossier, qui citent le partenaire ou un lot du dossier, autour des dates du dossier
function tfPropositions(db, d) {
  if (!d || d.solde) return []; const p = tfPartenaire(db, d); const nom = norm((p && p.nom) || ''); const lots = new Set((d.lignes || []).map((l) => l.lotId).filter(Boolean)); const out = []; const R = getR(db); const dansTitre = new Set(tfTitres(db, d).flatMap((t) => t.opIds || []));
  const pris = new Set(); tfDossiers(db).forEach((x) => ['aller', 'retour'].forEach((g) => (x[g] || []).forEach((r) => { if (r) pris.add(`${r.kind === 'hab' ? 'hab' : 'op'}:${r.id}`); })));
  const essai = (kind, x) => {
    if (!x || !x.id || pris.has(`${kind}:${x.id}`) || !isoOK(x.date)) return;
    for (const leg of ['aller', 'retour']) {
      if (!tfRefPossible(d.sens, leg, kind, x)) continue;
      const min = leg === 'aller' ? addDays(d.date, -30) : d.date; const max = leg === 'aller' ? addDays(d.date, 60) : '9999-12-31'; if (x.date < min || x.date > max) continue;
      const pid = x.apporteurId || (x.sortie || {}).destinataireId || (x.compte || {}).partenaireId || ''; const dest = norm(`${x.destinataire || ''} ${kind === 'hab' ? habExpeditions(x).map((e) => e.destinataire || '').join(' ') : ''}`);
      const cite = (pid && pid === d.partenaireId) || (x.type === 'entree_mout' && (x.entrees || []).some((e) => e && ligneApporteurs(e, x).some((a) => a.id === d.partenaireId))) || (nom.length > 2 && dest.includes(nom)) || dansTitre.has(x.id);
      const lot = leg === 'aller' && x.type === 'sortie' && x.sousType === 'envoi_prestation' && lots.size > 0 && lots.has(tmLotDeOp(db, R, x));
      if (cite || lot) { out.push({ leg, kind, id: x.id, date: x.date, src: x }); return; }
    }
  };
  (db.ops || []).forEach((x) => essai('op', x)); (db.habillages || []).forEach((x) => essai('hab', x));
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(0, 60);
}

/* ---------- retours notés à la main (sans saisie dans le journal) ---------- */
function tfRetourAjouter(db, id, s, uid) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (d.solde) return fail('Ce dossier est soldé : rouvrez-le pour le modifier.'); const x = s || {};
  if (!isoValide(x.date)) return fail('Indiquez la date du retour.', { champ: 'date' }); if (x.date < d.date) return fail('Le retour ne peut pas précéder l’envoi.', { champ: 'date' });
  const v = tfQte(x.volL); const n = tfQte(x.nb); if (Number.isNaN(v)) return fail('Volume revenu : nombre invalide.', { champ: 'volL' }); if (Number.isNaN(n) || (n !== null && Math.round(n) !== n)) return fail('Flacons revenus : un nombre entier.', { champ: 'nb' });
  if (!(v > 0) && !(n > 0)) return fail('Indiquez le volume ou le nombre de flacons revenus.', { champ: 'volL' });
  if (!Array.isArray(d.retours)) d.retours = []; if (d.retours.length >= TF_RETOURS_MAX) return fail(`Au plus ${TF_RETOURS_MAX} retours.`);
  d.retours.push({ id: nid(db, 'tfr'), date: x.date, ...(v > 0 ? { volL: v } : {}), ...(n > 0 ? { nb: n } : {}), notes: tfTxt(x.notes, 200), par: uid || '' }); return okr();
}
function tfRetourRetirer(db, id, rid) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (d.solde) return fail('Ce dossier est soldé : rouvrez-le pour le modifier.'); const n = (d.retours || []).length;
  d.retours = (d.retours || []).filter((r) => !r || r.id !== rid); return d.retours.length === n ? fail('Retour introuvable.') : okr();
}

/* ---------- bilan, état, pertes (recalculés) ---------- */
function tfBilan(db, R, d) {
  const tot = (L) => ({ volL: tfR2(sum(L, (x) => num(x.volL))), nb: sum(L, (x) => num(x.nb)), kg: tfR2(sum(L, (x) => num(x.kg))) });
  const A = tfRefs(db, d, 'aller').filter((r) => r.src); const B = tfRefs(db, d, 'retour').filter((r) => r.src); const L = d.lignes || []; const prevu = tot(L);
  const saisi = tot(A.map((r) => tfRefQuantite(db, R, r.kind, r.src))); const envoye = A.length ? saisi : prevu;
  const revenu = tot([...B.map((r) => tfRefQuantite(db, R, r.kind, r.src)), ...(d.retours || []).filter(Boolean)]);
  let attenduL = tfR2(sum(L, (x) => num(x.attenduL))); const attenduNb = sum(L, (x) => num(x.attenduNb)); let deduit = false;
  if (!(attenduL > 0) && !(attenduNb > 0) && envoye.volL > 0) { attenduL = tfR2(envoye.volL * (1 - num(d.pertesPct) / 100)); deduit = true; }
  const reste = { volL: attenduL > 0 ? Math.max(0, tfR2(attenduL - revenu.volL)) : 0, nb: attenduNb > 0 ? Math.max(0, attenduNb - revenu.nb) : 0 };
  const complet = (attenduL > 0 || attenduNb > 0) && (!(attenduL > 0) || revenu.volL >= attenduL - Math.max(TF_TOL_L, attenduL * 0.001)) && (!(attenduNb > 0) || revenu.nb >= attenduNb);
  // volume en moins entre l'envoi et le retour : comparable seulement quand les deux sont des volumes
  const ecartL = envoye.volL > 0 && revenu.volL > 0 ? tfR2(envoye.volL - revenu.volL) : null; const admisL = envoye.volL > 0 && num(d.pertesPct) > 0 ? tfR2(envoye.volL * num(d.pertesPct) / 100) : null;
  return { envoye, prevu, saisi: A.length ? saisi : null, revenu, attendu: { volL: attenduL, nb: attenduNb, deduit }, reste, complet, ecartL, admisL, nAller: A.length, nRetour: B.length + (d.retours || []).length };
}
function tfEtat(db, R, d, auj) {
  if (d.solde) return { id: 'solde', jours: 0 }; const b = tfBilan(db, R, d); if (b.complet) return { id: 'complet', jours: 0 }; const j = auj || todayISO();
  if (d.retourPrevu && d.retourPrevu < j) return { id: 'retard', jours: daysBetween(d.retourPrevu, j) };
  return { id: b.revenu.volL > 0 || b.revenu.nb > 0 ? 'partiel' : 'attente', jours: d.retourPrevu ? -daysBetween(j, d.retourPrevu) : 0 };
}
function tfSolder(db, R, id, s, uid, maintenant) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (d.solde) return fail('Ce dossier est déjà soldé.'); const x = s || {}; const date = x.date || todayISO();
  if (!isoValide(date) || date < d.date) return fail('Date invalide.', { champ: 'date' }); const b = tfBilan(db, R, d); const motif = tfTxt(x.motif, 300);
  if (!b.complet && !motif) return fail('Tout n’est pas revenu : indiquez pourquoi le dossier est soldé.', { champ: 'motif' });
  d.solde = { le: maintenant || new Date().toISOString(), par: uid || '', date, ...(b.ecartL !== null ? { pertesL: b.ecartL } : {}), motif }; return okr();
}
function tfRouvrir(db, id) { const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (!d.solde) return fail('Ce dossier n’est pas soldé.'); delete d.solde; return okr(); }

/* ---------- rappels : retours en retard ou proches ---------- */
function tfRappels(db, R, auj) {
  if (!tfActif(db)) return []; const j = auj || todayISO(); const out = [];
  tfDossiers(db).forEach((d) => { if (d.solde || !d.retourPrevu) return; const e = tfEtat(db, R, d, j); if (e.id === 'complet') return; if (e.id === 'retard') out.push({ d, retard: true, jours: e.jours }); else { const n = daysBetween(j, d.retourPrevu); if (n >= 0 && n <= TF_PROCHE_JOURS) out.push({ d, retard: false, jours: n }); } });
  return out.sort((a, b) => (a.d.retourPrevu < b.d.retourPrevu ? -1 : 1));
}
const tfBadge = (db, R, auj) => tfRappels(db, R, auj).filter((x) => x.retard).length || null;

/* ---------- titres de mouvement ---------- */
// l'envoi de VOTRE vin et le renvoi du vin d'un client partent de chez vous : c'est le seul titre qu'Œnotrack prépare. L'autre est émis par
// le partenaire : seul son n° se note (titreRecu).
const tfLegSortante = (d) => (d && d.sens === 'client' ? 'retour' : 'aller');
function tfTitres(db, d) {
  if (!d || typeof tmTitres !== 'function') return []; const ids = new Set(d.titreIds || []); const S = tfRefs(db, d, tfLegSortante(d)); const ops = new Set(S.filter((r) => r.kind === 'op').map((r) => r.id)); const habs = new Set(S.filter((r) => r.kind === 'hab').map((r) => r.id));
  return tmTitres(db).filter((t) => ids.has(t.id) || (t.opIds || []).some((o) => ops.has(o)) || (t.articles || []).some((a) => a && a.habId && habs.has(a.habId)));
}
const tfDossierDuTitre = (db, t) => (t && t.id ? tfDossiers(db).find((d) => (d.titreIds || []).includes(t.id)) || tfDossiers(db).find((d) => tfTitres(db, d).some((x) => x.id === t.id)) || null : null);
const tfMention = (d) => (d && typeof d.mention === 'string' ? d.mention : TF_MENTION);
// mention portée par le fichier d'un DAE (informations complémentaires du transport, case 16f) : lue par tmObjetDae
const tfMentionTitre = (db, t) => { if (!tfActif(db) || !tfDossiers(db).length) return ''; const d = tfDossierDuTitre(db, t); return d ? tfMention(d) : ''; };
function tfTitreNotes(d) {
  const leg = tfLegSortante(d); const r = d.titreRecu || {};
  return [`${tfMention(d) ? `Mention « ${tfMention(d)} ». ` : ''}Dossier ${d.numero} : ${leg === 'aller' ? 'envoi au prestataire' : 'retour au client'}.`, leg === 'retour' && r.numero ? `Titre de l’envoi : ${r.numero}${r.date ? ` du ${fmtDate(r.date)}` : ''}.` : '', leg === 'aller' && d.retourPrevu ? `Retour prévu le ${fmtDate(d.retourPrevu)}.` : ''].filter(Boolean).join(' ');
}
function tfTitrePreparer(db, R, id, o, uid, maintenant) {
  const d = tfDe(db, id); if (!d) return fail('Dossier introuvable.'); if (typeof tmSave !== 'function' || !docExpActif(db, 'titresMouvement')) return fail('Les titres de mouvement ne sont pas activés (Paramètres › Documents expérimentaux).');
  if (d.solde) return fail('Ce dossier est soldé : rouvrez-le pour le modifier.'); const leg = tfLegSortante(d); const S = tfRefs(db, d, leg).filter((r) => r.src);
  const ops = S.filter((r) => r.kind === 'op' && tmOpTitrable(r.src) && !tmDeOp(db, r.id)); const habs = S.filter((r) => r.kind === 'hab' && !tmDeHab(db, r.id)); let titre = null; let autres = 0;
  if (ops.length) { const r = tmDepuisOps(db, R, ops.map((x) => x.id)); if (!r.ok) return r; titre = r.titre; } else if (habs.length) { const r = tmDepuisHabillage(db, R, habs[0].id); if (!r.ok) return r; titre = r.titre; autres = habs.length - 1; } else if (S.length) return fail('Les saisies de ce dossier ont déjà leur titre de mouvement.');
  else if (leg === 'retour') return fail('Reliez d’abord l’expédition du retour : son produit et son volume remplissent le titre.');
  else {
    const typeDe = (l) => (l.kg > 0 && !(l.volL > 0) && !(l.nb > 0) ? 'mvv' : l.lotId ? tmTypePropose(db, R, { lotId: l.lotId }) : 'dae'); const type = typeDe(d.lignes[0]); const L = d.lignes.filter((l) => typeDe(l) === type); autres = d.lignes.length - L.length;
    const articles = L.map((l) => { const nb = num(l.nb); const volL = num(l.volL) || nb * 0.75; if (l.kg > 0 && !(volL > 0)) return { produit: 'M001', designation: l.designation, poidsNet: l.kg, nc: '08061090', lotId: l.lotId || '' };
      const a = tmArticleDepuisLot(db, R, type, l.lotId || '', { volL, nb, contenanceL: 0.75, date: d.date }); return { ...a, designation: a.designation || l.designation, ...(!l.lotId && type !== 'mvv' ? { descCom: l.designation } : {}) }; });
    titre = { type, action: 'creation', circulation: 'france', date: d.date, heure: '', facture: { numero: '', date: '' }, transport: { mode: '3', duree: 4, uniteDuree: 'H', organisateur: '1', transporteur: {}, unites: [{ code: '2', immat: '', scelle: '' }] }, articles, opIds: [] };
  }
  const p = tmPartenaire(db, d.partenaireId) || {};
  titre = { ...titre, destinationType: '1', destinataire: { partenaireId: d.partenaireId, ident: p.ident || '', tva: p.tva || '', nom: p.nom || '', rue: p.rue || '', numero: p.numero || '', cp: p.cp || '', ville: p.ville || '' }, livraison: p.entrepot ? { ident: p.entrepot } : {}, expedition: {}, facture: { ...(titre.facture || {}), numero: (titre.facture || {}).numero || d.numero }, notes: tfTitreNotes(d) };
  const r = tmSave(db, titre, null, uid, maintenant); if (!r.ok) return r; d.titreIds = uniq([...(d.titreIds || []), r.id]); return okr({ id: r.id, numero: r.numero, autres });
}

/* ---------- DRM : mouvements temporaires (proposés, à vérifier) ---------- */
// lignes proposées d'une période : une par saisie reliée. compte = reprise dans la DRM ; raison = pourquoi elle ne l'est pas
function tfDrmLignes(db, d1, d2) {
  const g = tfReglage(db); const R = getR(db); const out = [];
  tfDossiers(db).forEach((d) => { const poste = tfPoste(db, d); ['aller', 'retour'].forEach((leg) => tfRefs(db, d, leg).forEach((r) => { const date = tfRefDate(r); if (!r.src || (d1 && date < d1) || (d2 && date > d2)) return; const q = tfRefQuantite(db, R, r.kind, r.src);
    const raison = poste === TF_AUCUN ? 'aucun' : d.sens === 'client' && g.client !== 'temporaires' ? 'client' : r.kind === 'hab' ? 'hab' : r.src.type === 'apport' ? 'raisins' : !g.drm ? 'reglage' : '';
    out.push({ dossierId: d.id, numero: d.numero, partenaireId: d.partenaireId, sensDossier: d.sens, leg, kind: r.kind, id: r.id, date, sens: tfJambe(d.sens, leg) === 'sortie' ? 'S' : 'E', poste, volL: q.volL, nb: q.nb, kg: q.kg, compte: !raison, raison }); })); });
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
const TF_RAISONS = {
  aucun: 'Poste « Aucun » choisi : la ligne reste où la DRM la range.',
  client: 'Vin d’un client : aucun texte lu ne dit la rubrique du prestataire. La ligne reste où la DRM la range.',
  hab: 'Flacons mis en carton : leurs sorties se saisissent à la main dans la DRM.',
  raisins: 'Raisins : la DRM compte le volume obtenu, pas le poids.',
  reglage: 'Proposition seulement : activez la reprise dans le réglage ci-dessous.',
};
// reclassement d'une opération reliée : la rubrique change, le volume n'est jamais ajouté (il quitte les sorties définitives ou les autres entrées)
const TF_DRM_DEPUIS = { S: ['definitives'], E: ['autresE', 'achats', 'production'] };
function tfDrmReclasser(db) {
  if (!tfActif(db)) return null; const g = tfReglage(db); if (!g.drm || !tfDossiers(db).length) return null; const M = {};
  tfDossiers(db).forEach((d) => { const poste = tfPoste(db, d); if (!TF_CLES.includes(poste) || (d.sens === 'client' && g.client !== 'temporaires')) return; ['aller', 'retour'].forEach((leg) => (d[leg] || []).forEach((r) => { if (r && r.id && r.kind !== 'hab') M[r.id] = { cle: poste, sens: tfJambe(d.sens, leg) === 'sortie' ? 'S' : 'E', obs: `Mouvements temporaires : dossier ${d.numero}` }; })); });
  return Object.keys(M).length ? (opId, sens, k) => { const m = M[opId]; return m && m.sens === sens && TF_DRM_DEPUIS[sens].includes(k) ? m : null; } : null;
}

/* ---------- points à vérifier d'un dossier, compte de propriété ---------- */
function tfPoints(db, R, d) {
  const out = []; const b = tfBilan(db, R, d); const p = tfPartenaire(db, d); const sortante = tfLegSortante(d); const pt = (k, msg) => out.push({ k, msg });
  ['aller', 'retour'].forEach((leg) => { if (tfRefs(db, d, leg).some((r) => !r.src)) pt(`perdue-${leg}`, leg === 'aller' ? 'Une saisie reliée à l’envoi n’existe plus dans le journal.' : 'Une saisie reliée au retour n’existe plus dans le journal.'); });
  if (!b.nAller) pt('aller', tfJambe(d.sens, 'aller') === 'sortie' ? 'Aucune expédition reliée : les quantités de l’envoi sont celles du dossier.' : 'Aucune réception reliée : les quantités de l’envoi sont celles du dossier.');
  if (b.saisi && b.prevu.volL > 0 && Math.abs(b.prevu.volL - b.saisi.volL) > Math.max(1, b.prevu.volL * 0.01)) pt('ecart', `Le dossier indique ${fmtL(b.prevu.volL)} envoyés, les saisies reliées ${fmtL(b.saisi.volL)}.`);
  const g = p && p.titre && p.titre.ident; if (!g) pt('accise', d.sens === 'prestataire' ? 'N° d’accise du prestataire non noté : le travailleur à façon doit être entrepositaire agréé (à vérifier).' : 'N° d’accise du client non noté : il est demandé pour le DAE du retour.');
  if (typeof tmTitres === 'function' && docExpActif(db, 'titresMouvement') && (sortante === 'aller' || b.nRetour) && !tfTitres(db, d).length) pt('titre', sortante === 'aller' ? 'Aucun titre de mouvement relié à l’envoi.' : 'Aucun titre de mouvement relié au retour.');
  if (!(d.titreRecu || {}).numero && (sortante === 'retour' || b.nRetour)) pt('titreRecu', sortante === 'retour' ? 'N° du titre reçu avec le vin du client non noté.' : 'N° du titre émis par le prestataire pour le retour non noté.');
  if (b.ecartL !== null && b.ecartL < -TF_TOL_L) pt('plus', `Il est revenu ${fmtL(-b.ecartL)} de plus que le volume envoyé : liqueur, sucre ou erreur de saisie.`);
  if (b.ecartL > 0 && b.admisL !== null && b.complet && b.ecartL > b.admisL + TF_TOL_L) pt('pertes', `Pertes de ${fmtL(b.ecartL)}, au-delà des ${fmtL(b.admisL)} admis.`);
  const c = tfCompte(db, d); if (c && c.k !== 'ok') pt('compte', c.msg);
  return out;
}
// le vin d'un client reste à lui : son compte (0.134, 0.138) suit les réceptions et les expéditions, jamais le dossier
function tfCompte(db, d) {
  if (!d || typeof pcActif !== 'function' || !pcActif(db)) return null; const p = tfPartenaire(db, d); if (!p) return null;
  if (d.sens === 'prestataire') { const n = tfRefs(db, d, 'aller').filter((r) => r.src && pcOpCompteActif(r.src)).length; return n ? { k: 'vous', msg: 'Une expédition de ce dossier est mise au compte d’un client : votre vin envoyé en prestation reste à vous.' } : null; }
  if (!pcClient(p)) return { k: 'nonClient', msg: 'Ce partenaire n’est pas marqué « client » : son vin n’est suivi dans aucun compte.' };
  const sans = [...tfRefs(db, d, 'aller'), ...tfRefs(db, d, 'retour')].filter((r) => r.src && !pcMouvsLies(db, r.kind, r.id).length && !pcApresMouvs(db, r.kind, r.id).length).length;
  if (sans) return { k: 'sans', msg: `${sans} saisie(s) de ce dossier sans mouvement dans le compte du client.` };
  const S = pcComptes(db, { partenaireId: p.id })[p.id] || {}; return { k: 'ok', msg: '', soldeL: tfR2(sum(Object.values(S), (x) => num(x.volL))) };
}

/* ---------- relevé, tableur, registre de travail ---------- */
function tfQteTexte(q) { const L = []; if (q.kg > 0) L.push(`${fmt(q.kg, 0)} kg`); if (q.volL > 0) L.push(fmtL(q.volL)); if (q.nb > 0) L.push(`${fmt(q.nb)} fl.`); return L.join(' · '); }
function tfReleve(db, R, o) {
  const x = o || {}; const auj = x.auj || todayISO();
  const L = tfDossiers(db).filter((d) => (!x.partenaireId || d.partenaireId === x.partenaireId) && (!x.sens || d.sens === x.sens) && (!x.id || d.id === x.id) && (!x.du || (d.solde ? (d.solde.date || d.date) >= x.du : true)) && (!x.au || d.date <= x.au))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.numero).localeCompare(String(b.numero))));
  return L.map((d) => ({ d, partenaire: tfPartenaire(db, d), bilan: tfBilan(db, R, d), etat: tfEtat(db, R, d, auj), titres: tfTitres(db, d), points: tfPoints(db, R, d) }));
}
const TF_ENTETES = ['Dossier', 'Sens', 'Partenaire', 'Prestations', 'Envoi le', 'Envoyé (hL)', 'Envoyé (flacons)', 'Envoyé (kg)', 'Retour prévu le', 'Attendu (hL)', 'Attendu (flacons)', 'Revenu (hL)', 'Revenu (flacons)', 'Volume en moins (hL)', 'Pertes supportées par', 'État', 'Titres de mouvement', 'Titre reçu', 'Notes'];
function tfLignesTableau(db, R, rows) {
  const hl = (v) => (v > 0 ? Math.round(v) / 100 : ''); const n = (v) => (v > 0 ? v : '');
  return rows.map((x) => { const { d, bilan: b } = x; return [d.numero, (TF_SENS.find((s) => s.id === d.sens) || {}).label || '', (x.partenaire || {}).nom || '', [...tfPrestationsLabels(d), d.prestationTexte].filter(Boolean).join(', '), d.date, hl(b.envoye.volL), n(b.envoye.nb), n(b.envoye.kg), d.retourPrevu || '', hl(b.attendu.volL), n(b.attendu.nb), hl(b.revenu.volL), n(b.revenu.nb), b.ecartL === null ? '' : Math.round(b.ecartL) / 100,
    d.pertesA ? (TF_PERTES.find((p) => p.id === d.pertesA) || {}).label : '', TF_ETATS[x.etat.id][0], x.titres.map((t) => `${t.numero}${t.reference ? ` (${t.reference})` : ''}`).join(', '), (d.titreRecu || {}).numero || '', d.notes || '']; });
}
const tfFeuilles = (db, R, o) => { const rows = tfReleve(db, R, o); return [{ nom: 'Travail à façon', lignes: [TF_ENTETES, ...tfLignesTableau(db, R, rows)] }]; };
// registre au format des Registres (contrat commun de la refonte 0.188 à 0.192) : à ajouter à la liste par une ligne gardée par typeof
function tfRegistre(db, R, ok) {
  if (!tfActif(db) || !tfDossiers(db).length) return null; const rows = tfReleve(db, R, {}).filter((x) => !ok || ok(x.d.date)); const L = rows.map((x) => x.d.date).sort();
  return { id: 'travail_facon', title: 'Travail à façon (expérimental)', court: 'Travail à façon', groupe: 'travail', desc: 'Dossiers de travail à façon : envoi, retour, pertes, titres.', aide: TF_AVERT, headers: TF_ENTETES, rows: tfLignesTableau(db, R, rows),
    liens: rows.map((x) => { const r = [...tfRefs(db, x.d, 'aller'), ...tfRefs(db, x.d, 'retour')].find((y) => y.src); return r ? { kind: r.kind, id: r.id } : null; }), aCompleter: rows.filter((x) => x.points.length && x.etat.id !== 'solde').length, derniere: L[L.length - 1] || '' };
}
