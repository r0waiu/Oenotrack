/* ============ OPÉRATIONS : état initial des formulaires et construction des spécifications ============ */
const S_ = (x) => (x === null || x === undefined ? '' : String(x));
// 0.48.0-alpha.1 : champ du formulaire en cause (data-champ), affiché sous le champ par la fiche
const err = (error, champ) => (champ ? { error, champ } : { error });
// 0.102.0-alpha.1 (audit des opérations, lot 4) : destination facultative d'une filtration, d'une centrifugation ou d'un passage au froid
// (le vin traité part dans un autre contenant : transfert lié) ; volume vide = tout le contenu
function envoiSpec(f, Rd) {
  if (!f.envoiDestId) return { envoi: null };
  const p = Rd.portions[f.portionId]; if (p && p.contenantId === f.envoiDestId) return { error: 'Le contenant de destination est celui où se trouve déjà le vin.', champ: 'envoi.destId' };
  const v = f.envoiVolL; if (v !== '' && v !== null && v !== undefined && !(num(v) > 0)) return { error: 'Volume envoyé : indiquez un volume, ou laissez vide pour tout envoyer.', champ: 'envoi.volL' };
  return { envoi: { destId: f.envoiDestId, ...(hasNum(v) ? { volL: num(v) } : {}) } };
}
// autres cuves d'un assemblage (le reste demeure dans la cuve de destination) : chaque ligne commencée doit être complète
function repartitionSpec(f) {
  const L = Array.isArray(f.repartition) ? f.repartition : []; if (f.mixtion) return { repartition: [] };
  for (let i = 0; i < L.length; i += 1) { const x = L[i] || {};
    if (!x.destId) return { error: `Autre cuve n° ${i + 1} : choisissez la cuve (ou retirez la ligne).`, champ: `repartition.${i}.destId` };
    if (x.destId === f.destId) return { error: `Autre cuve n° ${i + 1} : c’est déjà la cuve de destination.`, champ: `repartition.${i}.destId` };
    if (!(num(x.volL) > 0)) return { error: `Autre cuve n° ${i + 1} : indiquez le volume (hL).`, champ: `repartition.${i}.volL` }; }
  return { repartition: L.map((x) => ({ destId: x.destId, volL: num(x.volL) })) };
}
// unicité (0.41.0-alpha.1) : refusée sauf si la règle du stade autorise les doublons
// 0.127.0-alpha.1 : seulement parmi les lots nés à la même étape (le même n° à une autre étape est accepté)
const codePris = (db, stade, date, code, own) => codifUnicite(db, stade, date) === 'refus' && codePrisEtape(db, stade, code, own);
const takenCode = (db, code, exceptIds) => db.lots.some((l) => norm(l.code).trim() === norm(code).trim() && !(exceptIds || []).includes(l.id));
function nextCode(db, prefix, date) {
  const yy = pad(yearOf(date) % 100); let n = db.lots.filter((l) => String(l.code).startsWith(`${prefix}${yy}-`)).length + 1;
  let c = `${prefix}${yy}-${pad(n)}`; while (takenCode(db, c)) { n += 1; c = `${prefix}${yy}-${pad(n)}`; } return c;
}
const pickPerte = (db, id) => (db.lists.typesPerte.some((x) => x.id === id) ? id : (db.lists.typesPerte[0] || {}).id);
const LGN = (l) => (l || []).map((x) => ({ produitId: x.produitId, arrivageId: x.arrivageId || '', qty: S_(x.qty) }));
const PRU = (u) => (u || []).map((x) => ({ prepId: x.prepId, volL: S_(x.volL) }));
const PRT = (p) => (p || []).map((x) => ({ typeId: x.typeId, volL: S_(x.volL), ...(x && x.recupId ? { recupId: x.recupId, ...liesChoixChamp(x) } : x && x.envoiDist ? { envoiDist: { ...x.envoiDist } } : {}) }));

// code / désignation des moûts : le suffixe suit la fraction choisie (M26-02-C → M26-02-T1)
// Ligne de moût reçu (compartiment de citerne) : cépage, fraction, cru, revendication, et répartition sur une ou plusieurs cuves
const moutLine = (db, cid, e) => { e = e || {}; return { numLot: e.numLot || '', ...(e.codif ? { codif: e.codif } : {}), ...(e.champs ? { champs: Array.isArray(e.champs) ? champsEtat(e) : { ...e.champs } } : {}), ...(Array.isArray(e.champs) && e.champs.length ? { champsAv: e.champs } : {}) /* 0.179.0-alpha.1 : valeurs de champs retirés depuis, gardées */, apporteurs: Array.isArray(e.apporteurs) && e.apporteurs.length ? e.apporteurs.map((a) => ({ id: a.id, pct: S_(a.pct) })) : (e.apporteurId ? [{ id: e.apporteurId, pct: '' }] : []), analyses: Object.fromEntries(Object.entries(e.analyses || {}).map(([k, v]) => [k, S_(v)])), couleur: e.couleur || '' /* 0.204.0-alpha.1 : vide = proposée (moutLigneCouleur) */, parcelleId: e.parcelleId || '', compartiment: e.compartiment || '', cepageId: e.cepageId || (db.lists.cepages[0] || {}).id || '', fractionId: e.fractionId || (fracList(db)[0] || {}).id || '', cruId: e.cruId || '', qualifId: e.qualifId || 'conv', millesime: e.millesime || '', dests: (e.dests && e.dests.length ? e.dests : [{ contenantId: cid || '', volL: '' }]).map((d) => ({ contenantId: d.contenantId || '', volL: S_(d.volL) })) }; };
// onglets partenaires du formulaire (0.34.0-alpha.1) : f.partenaires [{ id, apporteurId, ref }] ; sans liste, le partenaire et le n° de bon de l'en-tête
const moutOnglets = (f) => { const L = Array.isArray(f && f.partenaires) ? f.partenaires.filter((p) => p && p.id) : []; return L.length ? L : [{ id: 'pa1', apporteurId: (f && f.apporteurId) || '', ref: (f && f.ref) || '' }]; };
const moutOngletDe = (P, e) => (e && e.partId && P.some((p) => p.id === e.partId) ? e.partId : P[0].id);
const moutStockCuve = (Rd, cid) => sum(Object.values((Rd && Rd.portions) || {}).filter((p) => p.contenantId === cid), (p) => p.vol);
// contenu d'une cuve avant la destination j du moût i : stock à la date + volumes des moûts précédents de la même entrée vers cette cuve
function moutVolAvant(Rd, f, i, j) { const cid = (((f.entrees || [])[i] || {}).dests || [])[j] ? f.entrees[i].dests[j].contenantId : ''; if (!cid) return 0; let v = moutStockCuve(Rd, cid); (f.entrees || []).forEach((e, k) => (e.dests || []).forEach((d, l) => { if ((k < i || (k === i && l < j)) && d.contenantId === cid) v += num(d.volL); })); return v; }
// Plan des lots créés : un par cuve de destination (codes automatiques : préfixe + suffixe de fraction, numérotés si besoin)
// contexte de codification d'une cuve de l'entrée de moûts (0.41.0-alpha.1) : moûts versés, au prorata des volumes
function moutCodifCtx(db, f, t) {
  const add = (m, k, v) => { if (k) m[k] = (m[k] || 0) + v; }; const comp = { cepages: {}, fractions: {}, crus: {}, qualifs: {}, apporteurs: {}, echelles: {} }; const mil = {};
  t.parts.forEach((p) => { add(comp.cepages, p.e.cepageId, p.vol); add(comp.fractions, p.e.fractionId, p.vol); add(comp.crus, p.e.cruId, p.vol); add(comp.qualifs, p.e.qualifId || 'conv', p.vol); add(comp.echelles, cruEchelle(db, p.e.cruId) || 'inconnu', p.vol); add(mil, String(p.e.millesime || f.millesime || yearOf(f.date)), p.vol); ((p.e.apporteurs || []).length ? p.e.apporteurs : [{ id: p.e.apporteurId || f.apporteurId }]).forEach((a) => add(comp.apporteurs, a && a.id, p.vol)); });
  const cepfrac = {}; t.parts.forEach((p) => { add(cepfrac, `${p.e.cepageId || '?'}|${p.e.fractionId || '?'}`, p.vol); }); // 0.63.0-alpha.1
  return { date: f.date, comp, cepfrac, millesimes: mil, qualif: minQualif(uniq(t.parts.map((p) => p.e.qualifId || 'conv'))), couleur: (t.parts[0] && (t.parts[0].e.couleur || moutLigneCouleur(db, t.parts[0].e))) || '', contenantId: t.contenantId, fractionId: t.fractions && t.fractions.length === 1 ? t.fractions[0] : '', choix: f.codifChoix || {} };
}
function moutPlan(db, f, own) {
  const tanks = []; const by = {};
  (f.entrees || []).forEach((e, i) => (e.dests || []).forEach((d) => { if (!d.contenantId) return; let t = by[d.contenantId]; if (!t) { t = by[d.contenantId] = { contenantId: d.contenantId, vol: 0, parts: [] }; tanks.push(t); } t.vol += num(d.volL); t.parts.push({ e, i, vol: num(d.volL) }); }));
  const base = String(f.code || '').trim(); const regle = codifActif(db, 'mout', f.date); const reserves = [];
  tanks.forEach((t) => { t.fractions = uniq(t.parts.map((p) => p.e.fractionId).filter(Boolean)); t.qualifs = uniq(t.parts.map((p) => p.e.qualifId || 'conv')); const sfx = t.fractions.length === 1 ? ((fracDef(db, t.fractions[0]) || {}).suffix || '') : ''; t.auto = sfx && base ? `${base}-${sfx}` : base;
    // 0.64.0-alpha.1 : cuve déjà occupée, lots de cuve automatiques → ce lot n'est qu'un passage (aussitôt réuni au lot de la cuve) : il prend
    // le n° des moûts versés, la règle « mout » ne consomme pas de rang
    if (typeof cuveAutoOccupee === 'function' && cuveAutoOccupee(db, t.contenantId, f.date, reunionDeForm(f))) { const n = uniq(t.parts.map((p) => String(p.e.numLot || '').trim()).filter(Boolean)); if (n.length) { t.passage = true; t.auto = n.join('+'); return; } }
    if (regle) { t.gen = codifGenerer(db, 'mout', { ...moutCodifCtx(db, f, t), reserves, exclure: own || [] }); if (t.gen.ok && t.gen.code) { t.auto = t.gen.code; reserves.push({ cle: t.gen.cle, cpt: t.gen.cpt, code: t.gen.code }); } } }); // codification (0.41.0-alpha.1)
  const cnt = {}; tanks.forEach((t) => { cnt[t.auto] = (cnt[t.auto] || 0) + 1; }); const seen = {};
  tanks.forEach((t) => { if (cnt[t.auto] > 1) { seen[t.auto] = (seen[t.auto] || 0) + 1; t.auto = `${t.auto}-${seen[t.auto]}`; } });
  tanks.forEach((t) => {
    const ov = (f.lotCodes || {})[t.contenantId] || {};
    t.code = String(ov.code || '').trim() || t.auto;
    const PF = moutOnglets(f); const apIds = PF.length > 1 ? uniq(t.parts.map((p) => ((p.e.apporteurs || [])[0] || {}).id || (PF.find((x) => x.id === moutOngletDe(PF, p.e)) || {}).apporteurId).filter(Boolean)) : (f.apporteurId ? [f.apporteurId] : []); // plusieurs partenaires (0.34.0-alpha.1)
    t.designationAuto = `Moût ${t.fractions.map((x) => fracLabel(db, x).toLowerCase()).join(' + ')}${apIds.length ? ` – ${apIds.map((id) => apporteurName(db, id)).join(' + ')}` : ''}`;
    t.designation = String(ov.designation || '').trim() || t.designationAuto; t.qualif = minQualif(t.qualifs);
  });
  return tanks;
}
function opInit(type, old, db, date) {
  const o = old || {}; const base = { date: o.date || date, notes: o.notes || '', operateurs: Array.isArray(o.operateurs) ? [...o.operateurs] : [], champs: champsEtat(o), ...(['froid', 'tirage', 'degorgement', 'intrant', 'suivi', 'assemblage', 'jaugeage', 'sortie'].includes(type) ? { equipementIds: Array.isArray(o.equipementIds) ? [...o.equipementIds] : [] } : {}), // 0.115.0-alpha.1 : équipements utilisés (froid, chauffage, tirage, dégorgement)
    jauges: Array.isArray(o.jauges) ? o.jauges.filter((j) => j && j.champ) : [], sousType: o.sousType || '', ...rxChampsForm(type, o), stade: o.stade || '', couleur: o.couleur || '', stadeManuel: !!(old && o.stade), couleurManuel: !!(old && o.couleur),
    amont: Array.isArray(o.amont) ? o.amont : [], traceExports: Array.isArray(o.traceExports) ? o.traceExports : [], // 0.27.0-alpha.1 : traçabilité amont reçue, fichiers de traçabilité exportés
    enrichissement: o.enrichissement && typeof o.enrichissement === 'object' ? o.enrichissement : null,
    ...(OPS_AVEC_HEURE.includes(type) ? { heure: opHeure(o) } : {}), // 0.173.0-alpha.1 : heure de l'opération, gardée à la correction
    compte: old ? (o.compte && typeof o.compte === 'object' ? { ...o.compte } : null) : undefined, // 0.138.0-alpha.1 : compte du client (nouvelle saisie : case cochée d'office)
    codifChoix: { ...((((o.lotSpec || o.lotFiniSpec || o.parentSpec || o).codif) || ((o.lots || [])[0] || {}).codif || {}).choix || {}) } }; // choix de la codification des lots (0.41.0-alpha.1) // 0.29.0-alpha.1 : calcul de l'enrichissement (simulateur)
  switch (type) {
    case 'apport': return { ...base, cepageId: o.cepageId || (db.lists.cepages[0] || {}).id, complantation: apportComplante(o) ? apportCepages(o) : [], kg: S_(o.kg), qualifId: o.qualifId || 'conv', apporteurId: o.apporteurId || '', cruId: o.cruId || '', parcelleId: o.parcelleId || '', ref: o.ref || '', heurePesee: (o.pesee || {}).heure || '' };
    case 'entree_mout': { const codes = {}; (o.lots || []).forEach((l) => { codes[l.contenantId] = { code: l.code || '', designation: l.designation || '' }; });
      // ligne réécrite par une version antérieure : n° de lot, analyses et partenaires repris de la copie (entreesExtra)
      const lignes = (o.entrees && o.entrees.length ? o.entrees : [null]).map((e, i) => { if (!e) return e; const { cle, ...x } = ligneExtra(o, i, e); if ((x.apporteurs || []).length && e.apporteurId && x.apporteurs[0].id !== e.apporteurId) delete x.apporteurs; // partenaire changé ensuite : on garde le sien
        return { ...e, ...(e.numLot ? {} : x.numLot ? { numLot: x.numLot } : {}), ...((e.apporteurs || []).length ? {} : (x.apporteurs || []).length ? { apporteurs: x.apporteurs } : {}), ...(e.analyses && Object.keys(e.analyses).length ? {} : x.analyses ? { analyses: x.analyses } : {}), ...(e.champs || !x.champs ? {} : { champs: x.champs }) }; });
      // plusieurs partenaires dans la citerne (0.34.0-alpha.1) : un onglet chacun (partenaire, n° de bon / DAE) ; hauteurs mesurées en cuve (épalement)
      const P = moutPartenaires(o).map((p) => ({ id: p.id, apporteurId: p.apporteurId || '', ref: p.ref || '' })); const JC = Array.isArray(o.jaugesCuves) ? o.jaugesCuves.filter((x) => x && x.cle) : [];
      return { ...base, apporteurId: P[0].apporteurId, ref: P[0].ref, partenaires: P, immat: o.immat || '', millesime: o.millesime || '', code: ((o.lots || [])[0] || {}).code || '', entrees: lignes.map((e) => { const L0 = moutLine(db, '', e); if (old && !L0.couleur) L0.couleur = couleurDefaut(db); const j = e && (o.jauges || []).find((x) => x && x.cle && x.cle === cleLigne(e));
        const L1 = { ...L0, partId: lignePartId(o, e, P), dests: L0.dests.map((d) => { const h = e && JC.find((x) => x.cle === cleLigne(e) && x.contenantId === d.contenantId); return h ? { ...d, hauteur: S_(h.apres) } : d; }) };
        return j ? { ...L1, creux: S_(j.apres), baremeId: j.baremeId || '' } : L1; }), lotCodes: codes }; }
    case 'pressurage': {
      const ps = o.parentSpec || {}; const frac = {};
      fracPress(db, (o.fractions || []).map((y) => y.fractionId)).forEach((fr) => { const x = (o.fractions || []).find((y) => y.fractionId === fr.id); frac[fr.id] = { volL: x ? S_(x.volL) : '', contenantId: x ? x.contenantId : '', code: x ? x.code : '' }; });
      return { ...base, equipementId: o.equipementId || 'pressoir', charges: o.charges ? o.charges.map((c) => ({ apportId: c.apportId, kg: S_(c.kg) })) : [{ apportId: '', kg: '' }], code: ps.code || '', designation: ps.designation || '', millesime: ps.millesime || '', qualifId: ps.qualifId || 'conv', frac, heureDebut: (o.marc || {}).heureDebut || '' };
    }
    case 'debourbage': case 'soutirage': case 'transfert':
      return { ...base, portionId: o.portionId || '', volL: S_(o.volL), destId: o.destId || '', pertes: old ? PRT(distPertes(o)) : (type === 'transfert' ? [] : [{ typeId: pickPerte(db, type === 'debourbage' ? 'bourbes' : 'lies'), volL: '' }]), lignes: LGN(o.lignes), equipementIds: o.equipementIds || [] };
    case 'intrant': return { ...base, portionId: o.portionId || '', lignes: LGN(o.lignes), prepUses: PRU(o.prepUses), motif: o.motif || '' };
    case 'suivi': return { ...base, portionId: o.portionId || '', lignes: LGN(o.lignes), prepUses: PRU(o.prepUses), motif: o.motif || '', tempC: S_(o.tempC), densite: S_(o.densite) };
    case 'sortie': return { ...base, portionId: o.portionId || '', volL: S_(o.volL), motif: o.motif || '', destinataire: o.destinataire || '', ref: o.ref || '', ...(o.titreId ? { titreId: o.titreId } : {}) }; // 0.130.0-alpha.1 : sortie saisie depuis un titre de mouvement
    case 'froid': return { ...base, portionId: o.portionId || '', tempC: S_(o.tempC), jours: S_(o.jours), lignes: LGN(o.lignes), envoiDestId: (o.envoi || {}).destId || '', envoiVolL: S_((o.envoi || {}).volL) };
    case 'filtration': return { ...base, portionId: o.portionId || '', methodeId: o.methodeId || (db.lists.methodesFiltration[0] || {}).id, equipementIds: o.equipementIds || [], lignes: LGN(o.lignes), pertes: PRT(distPertes(o)), envoiDestId: (o.envoi || {}).destId || '', envoiVolL: S_((o.envoi || {}).volL) };
    case 'jaugeage': return { ...base, portionId: o.portionId || '', volMesure: S_(o.volMesure), typeId: o.typeId || pickPerte(db, 'ecart'), hauteurMesure: S_(o.hauteurMesure), baremeId: o.baremeId || '', mesureJauge: o.mesureJauge || '' };
    case 'assemblage': { const ls = o.lotSpec || {}; return { ...base, sources: (o.sources || [{}, {}]).map((s) => ({ portionId: s.portionId || '', volL: S_(s.volL) })), destId: o.destId || '', repartition: (Array.isArray(o.repartition) ? o.repartition : []).map((x) => ({ destId: (x && x.destId) || '', volL: S_(x && x.volL) })), pertes: PRT(distPertes(o)), lignes: LGN(o.lignes), code: ls.code || '', designation: ls.designation || '', millesime: ls.millesime || '', ltype: ls.type || 'assemblage', cuveeId: o.cuveeId || '', chantierId: o.chantierId || '', ...(o.mixtion ? { mixtion: true, prepUses: PRU(o.prepUses), densBase: densiteForm(o.densBase), densMix: densiteForm(o.densMix), pointGL: S_(o.pointGL) } : {}) }; } // cuve de mixtion (0.42.0-alpha.2)
    case 'etape': return { ...base, lotId: o.lotId || '', newStade: o.newStade || (o.newType ? stadeFromType(o.newType) : ''), couleur: o.couleur || '', newType: o.newType || '', nb: S_(o.nb), format: o.format || '', deStade: o.deStade || '', dePlace: o.dePlace || '', deRangChoix: btDeRangValeur(o), versPlace: o.versPlace || '' /* 0.103.0-alpha.1 : bouteilles concernées */, rangement: btRangementVersForm(o.rangement) /* 0.146.0-alpha.1 */, ...(o.nouveauCode ? { nouveauCode: o.nouveauCode, codifAttribuer: true } : {}) };
    case 'reprise': { const ls = o.lotSpec || {}; base.apporteurId = o.apporteurId || ''; base.placeId = o.placeId || ''; const cp = {}; Object.keys(ls.cepages || {}).forEach((k) => { cp[k] = S_(ls.cepages[k]); }); const cr = Object.keys(ls.crus || {}).filter((k) => k !== '?').map((k) => ({ cruId: k, pct: S_(ls.crus[k]) })); return { ...base, crus: cr.length ? cr : [{ cruId: '', pct: '' }], echelle: ls.echelle || '', kind: num(o.nbBouteilles) > 0 || (Array.isArray(o.flacons) && o.flacons.length) ? 'bouteilles' : 'vin', flacons: receptionVersForm(o).length ? receptionVersForm(o) : [{ format: 'bouteille', nb: '', etat: 'lattes' }], finiDosage: S_((o.fini || {}).dosageGL), finiDdm: (o.fini || {}).ddm || '', /* 0.105.0-alpha.1 : flacons reçus (format + état) */ contenantId: o.contenantId || '', volL: S_(o.volL), nbBouteilles: S_(o.nbBouteilles), code: ls.code || '', designation: ls.designation || '', millesime: ls.millesime || '', ltype: ls.type || 'vin_reserve', qualifId: ls.qualifId || 'conv', cepages: cp, codeFournisseur: ls.codeFournisseur || '', origine: receptionOrigineDe(o), categorie: o.categorie || '' /* 0.204.0-alpha.1 : catégorie du vin reçu */ }; } // 0.95.0-alpha.2 : origine de la réception
    case 'preparation': return { ...base, ptype: o.ptype || 'liqueur_tirage', qualifId: o.qualifId || 'conv', code: o.code || '', volL: S_(o.volL), sourcePortionId: o.sourcePortionId || '', sourceVolL: S_(o.sourceVolL), lignes: LGN(liqLignesSansSucre(o.lignes, o.fonte)), eauL: S_(o.eauL), prepUses: PRU(o.prepUses), fonte: o.fonte && typeof o.fonte === 'object' ? { ...o.fonte } : null, contenantId: o.contenantId || '', levainPlan: o.levainPlan || null, pied: o.pied && typeof o.pied === 'object' ? { ...o.pied } : null }; // 0.42.0-alpha.1 : eau, liqueur du levain, fonte de liqueur, plan du levain
    case 'tirage': { const ls = o.lotSpec || {}; return { ...base, categorie: o.categorie || '' /* 0.204.0-alpha.1 : pétillant */, placeId: o.placeId || '', rangement: btRangementVersForm(o.rangement), sources: (o.sources || [{}]).map((s) => ({ portionId: s.portionId || '', volL: S_(s.volL) })), prepUses: PRU(o.prepUses), lignes: LGN(tirageLignesHorsFournitures(o)), fournitures: (Array.isArray(o.fournitures) ? o.fournitures : []).map((x) => ({ ...x, qty: S_(x.qty) })), consommables: consoVersForm(o.consommables) /* 0.182.0-alpha.1 */, nbBouteilles: S_(o.nbBouteilles), volBouteilleL: S_(o.volBouteilleL || db.settings.volBouteilleL), densBase: densiteForm(o.densBase), densMix: densiteForm(o.densMix), code: ls.code || '', designation: ls.designation || '', millesime: ls.millesime || '', ...(typeof ls.millesimeRevendique === 'boolean' ? { millesimeRevendique: ls.millesimeRevendique } : {}),
      formats: tirageFormatsDe(o).filter((x) => x.nb > 0 || !old).map((x) => ({ format: x.format, nb: S_(x.nb) })), mode: old ? tirageModeDe(old) : o.mode || tirageModeDefaut(db), prestataireId: (o.prestation || {}).fournisseurId || (old ? '' : tiragePrestaDefaut(db, o.chantierId)), prestaLiqueurL: S_((o.prestation || {}).liqueurL), /* 0.200.0-alpha.1 */ chantierId: o.chantierId || '', cuveeId: o.cuveeId || '', casse: S_(o.casse), pointGL: S_(o.pointGL), pompe: o.pompe ? clone(o.pompe) : null }; } // 0.42.0-alpha.2 : formats, mode, chantier, casse, pompe doseuse
    case 'casse': return { ...base, sourceLotId: o.sourceLotId || '', sourceKind: o.habId ? 'hab' : o.finiId ? 'fini' : 'lot', habId: o.habId || '', finiId: o.habId ? '' : o.finiId || '' /* 0.105.0-alpha.1 : sortie d'un lot fini */, nb: S_(o.nb), format: o.format || '', motif: o.motif || '', deStade: o.deStade || '', dePlace: o.dePlace || '', deRangChoix: btDeRangValeur(o), sortieDestinataireId: (o.sortie || {}).destinataireId || '', sortieRef: (o.sortie || {}).ref || '' }; // 0.88.0-alpha.1 (audit M-M8)
    case 'degorgement': { const ls = o.lotFiniSpec || (o.versFiniId ? { dosageGL: (o.versFiniSpec || {}).dosageGL } : {}); /* 0.165.0-alpha.1 : transvasage versé dans un lot fini existant */ const lq = o.liqueur || {}; return { ...base, sourceLotId: o.sourceLotId || '', nb: S_(o.nb), format: o.format || '', dePlace: o.dePlace || '', deRangChoix: btDeRangValeur(o), prepUses: PRU(o.prepUses), lignes: LGN(o.lignes), code: ls.code || '', designation: ls.designation || '', dosageGL: S_(ls.dosageGL), finiPlaceId: o.finiPlaceId || '', versFiniId: (!o.lotFiniId && o.versFiniId) || '',
      ecartees: btEcarts(o).map((x) => ({ motif: x.motif, nb: String(x.nb), precision: x.precision || '' })), liqueurTitre: S_(lq.titreGL), liqueurMl: S_(lq.mlCol), liqueurResiduel: S_(lq.residuelGL), depot: o.depot ? { ...o.depot, volL: S_(o.depot.volL) } : { volL: '' }, /* 0.170.0-alpha.1 : dépôt récupéré */ transvasage: estTransvasage(o) || o.sousType === TRANSVASAGE_SOUS_TYPE ? transvasageVersForm(o) : null, /* 0.104.0-alpha.1 : bouteilles écartées, liqueur par bouteille, transvasage */ ...(typeof ls.millesimeRevendique === 'boolean' ? { millesimeRevendique: ls.millesimeRevendique } : {}) }; }
    default: return base;
  }
}

/* ---------- stade et couleur du vin dans les opérations ---------- */
// VIN_CREE : l'opération crée des lots (leur stade et leur couleur) ; VIN_APRES : stade du lot traité après l'opération
const VIN_CREE = ['pressurage', 'entree_mout', 'assemblage', 'tirage', 'reprise'];
const VIN_APRES = ['debourbage', 'soutirage', 'transfert', 'intrant', 'froid', 'filtration', 'suivi'];
const LEVURE_RE = /levure|levain|saccharomyces|\bLSA\b|pied de cuve/i;
const BACT_RE = /bact[ée]r|oenococcus|malolact|\bFML\b/i;
const opLot = (Rd, portionId) => { const p = portionId && Rd.portions[portionId]; return p ? Rd.lots[p.lotId] || null : null; };
function vinPropose(type, f, db, Rd) {
  const after = (lot, role, why) => { const t = stadeRole(db, role); return lot && t && stadeIdx(db, lot.stade) < stadeIdx(db, t) ? { stade: t, why } : { stade: '', why: '' }; };
  // stade automatique réglé sur le type d'opération (catalogue) : appliqué s'il fait avancer le vin
  const cat = opDef(db, f.sousType || type); const sa = cat && cat.stadeAuto && cat.stadeAuto.actif ? stadeOrigine(db, cat.stadeAuto.stade) : '';
  if (sa && VIN_APRES.includes(type)) { const lot = opLot(Rd, f.portionId); if (lot && opStadeAuto(db, cat.id, lot.stade)) /* 0.204.0-alpha.1 : arrêt de fermentation compris */ return { stade: sa, why: `stade automatique de « ${cat.label} »` }; if (lot) return { stade: '', why: '' }; }
  if (cat && cat.stadeAuto && !cat.stadeAuto.actif && VIN_APRES.includes(type)) return { stade: '', why: '' }; // désactivé : pas de proposition
  switch (type) {
    case 'pressurage': { const c = pressurageCouleur(db, f.charges); return { stade: stadeRole(db, 'entree') || stadeList(db)[0].id, couleur: c.couleur, why: MOUT_COULEUR_POURQUOI[c.motif] || '' }; } // 0.204.0-alpha.1 (audit L6c-03)
    case 'entree_mout': return { stade: stadeRole(db, 'entree') || stadeList(db)[0].id, couleur: couleurDefaut(db), why: '' };
    case 'reprise': return { stade: (f.kind === 'bouteilles' ? stadeRole(db, 'tirage') : stadeRole(db, 'clair')) || stadeList(db)[0].id, couleur: couleurDefaut(db), why: '' };
    case 'assemblage': case 'tirage': {
      const ls = (f.sources || []).map((x) => opLot(Rd, x.portionId)).filter(Boolean); const cols = uniq(ls.map((l) => l.couleur).filter(Boolean)); const c = mixCouleur(db, cols) || couleurDefaut(db);
      const sts = uniq(ls.map((l) => l.stade).filter(Boolean)); const mix = stadeMix(db, sts); const st = type === 'tirage' ? (sa || stadeRole(db, 'tirage')) : stadeAssemblage(db, sts, sa || null);
      const whyStade = type === 'tirage' || !sts.length ? '' : `${sts.length > 1 ? `mélange ${sts.map((x) => stadeCourt(db, x)).join(' + ')} = ${stadeCourt(db, mix)}` : `stade des lots : ${stadeCourt(db, mix)}`}${st && st !== mix ? `, puis stade automatique de « ${cat ? cat.label : 'Assemblage'} » (vins) : ${stadeCourt(db, st)}` : ''}`;
      return { stade: st, whyStade, couleur: c, why: cols.length > 1 ? `${cols.map((x) => couleurLabel(db, x)).join(' + ')} → ${couleurLabel(db, c)}` : '' };
    }
    case 'debourbage': return after(opLot(Rd, f.portionId), 'debourbage', 'débourbage');
    case 'intrant': {
      const lot = opLot(Rd, f.portionId); const names = (f.lignes || []).map((l) => (db.produits.find((x) => x.id === l.produitId) || {}).nom || '').join(' | ');
      const preps = (f.prepUses || []).map((u) => (Rd.preps[u.prepId] || {}).ptype);
      if (BACT_RE.test(names) || preps.includes('pied_mlf')) return after(lot, 'bacteries', 'bactéries lactiques ajoutées');
      if (LEVURE_RE.test(names) || preps.includes('levain')) return after(lot, 'levurage', 'levures ajoutées');
      return { stade: '', why: '' };
    }
    default: return { stade: '', why: '' };
  }
}
// valeurs retenues : choix de l'utilisateur s'il a modifié le champ, sinon proposition automatique
function vinChoix(type, f, db, Rd) {
  const p = vinPropose(type, f, db, Rd);
  if (VIN_CREE.includes(type)) return { p, stade: (f.stadeManuel && f.stade) || p.stade, couleur: type === 'entree_mout' ? '' : ((f.couleurManuel && f.couleur) || p.couleur) };
  if (VIN_APRES.includes(type)) { const lot = opLot(Rd, f.portionId); const st = f.stadeManuel ? (f.stade || '') : p.stade; return { p, lot, stade: lot && st === lot.stade ? '' : st, couleur: '' }; }
  return { p, stade: '', couleur: '' };
}
function buildSpec(type, f, db, Rd, old) {
  const r = buildSpec0(type, f, db, Rd, old); if (!r.spec) return r;
  if (VIN_CREE.includes(type) || VIN_APRES.includes(type)) { const v = vinChoix(type, f, db, Rd); if (v.stade && !(type === 'reprise' && Array.isArray(r.spec.flacons))) r.spec.stade = v.stade; /* 0.105.0-alpha.1 : stade d'une réception de flacons = état des lignes */ if (v.couleur) r.spec.couleur = v.couleur; }
  if (f.sousType && f.sousType !== type) r.spec.sousType = f.sousType;
  { const h = ligneHeureSpec(type, f); if (h.msg) return err(h.msg, 'heure'); if (h.heure) r.spec.heure = h.heure; } // 0.173.0-alpha.1
  if (type === 'reprise') { const og = receptionOrigineNorm(f.origine); if (og) { r.spec.origine = og; const st = receptionSousType(og, f.sousType); if (st) r.spec.sousType = st; else delete r.spec.sousType; } } // 0.95.0-alpha.2 : l'origine (achat, retour de stockage, stock de départ) décide du sous-type enregistré
  if ((CUVE_AUTO_TYPES.includes(type) || (LIE_ENVOI_TYPES.includes(type) && f.envoiDestId)) && !(f.sousType && ['lot_cuve', 'ecoulage', 'pressurage_marcs'].includes(f.sousType))) { /* 0.102.0-alpha.1 : aussi le transfert lié d'une filtration ou d'un froid */ const rn = reunionDeForm(f, old); if (rn) r.spec.reunion = rn; } // 0.70.0-alpha.1 : réunion au versement
  const cx = codifAttacher(type, f, db, Rd, old, r.spec); if (cx) return err(cx, 'code'); // codification des lots (0.41.0-alpha.1)
  // formulaire personnalisé (0.16.0-alpha.1) : champs rendus obligatoires, valeurs des champs personnalisés (calculs compris)
  const catId = f.sousType || type; const pb = champsErreurDetail(db, catId, type, f, { nouveau: !old }); if (pb) return err(pb.msg, pb.champ);
  const ch = champsValeurs(type === 'entree_mout' ? persoDOperation(formulaireDe(db, catId).perso) : formulaireDe(db, catId).perso, f.champs, formuleVarsStd(type, f), old && old.champs); if (ch.length) r.spec.champs = ch;
  // mesures de jaugeage (📏, 0.17.0-alpha.1) : gardées à part (op.jauges) — une version antérieure les conserve telles quelles
  if (type === 'entree_mout') {
    const J = []; (f.entrees || []).forEach((e) => {
      if (!hasNum(e.creux)) return; const L = baremesCiterne(db, f.immat); const b = L.find((x) => String(x.compartiment) === String(e.compartiment || '').replace(/^c/i, '').trim()) || L.find((x) => x.id === e.baremeId) || (L.length === 1 ? L[0] : null); if (!b) return;
      const m = {}; (e.dests || []).filter((d) => num(d.volL) > 0).forEach((d) => { m[d.contenantId] = (m[d.contenantId] || 0) + num(d.volL); }); const vol = r2(sum(Object.keys(m).map((k) => r2(m[k]))));
      const rv = baremeVolume(b, e.creux); J.push({ cle: cleLigne({ compartiment: String(e.compartiment || '').trim(), cepageId: e.cepageId, fractionId: e.fractionId, volL: vol }), compartiment: String(b.compartiment), immat: b.immat, mesure: 'creux', apres: num(e.creux), volL: rv ? r2(rv.v) : null, baremeId: b.id });
    });
    if (J.length) r.spec.jauges = J;
  } else if (Array.isArray(f.jauges) && f.jauges.length) r.spec.jauges = f.jauges.filter((j) => j && j.champ && hasNum(j.apres));
  // traçabilité amont (fichier de l'expéditeur) et fichiers de traçabilité exportés : gardés avec l'opération (0.27.0-alpha.1)
  if (Array.isArray(f.amont) && f.amont.length) r.spec.amont = f.amont;
  if (Array.isArray(f.traceExports) && f.traceExports.length) r.spec.traceExports = f.traceExports;
  { const c = typeof pcOpSpecCompte === 'function' ? pcOpSpecCompte(db, type, f, r.spec, old) : undefined; if (c !== undefined) r.spec.compte = c; } // 0.138.0-alpha.1 : compte du client
  if (f.ia && typeof f.ia === 'object') r.spec.ia = f.ia; // 0.49.0-alpha.1 : formulaire prérempli par l'IA, relu puis validé (trace gardée par opSave)
  Object.assign(r.spec, rxChampsSpec(type, f, old)); // 0.189.0-alpha.1 : référence de la déclaration, échantillon conservé (facultatifs)
  if (type === 'intrant' && f.enrichissement && typeof f.enrichissement === 'object') r.spec.enrichissement = f.enrichissement; // TAP, TAV visé, méthode (simulateur, 0.29.0-alpha.1)
  // qui a réalisé l'opération (liste des opérateurs de la société) ; obligatoire si le réglage est activé (nouvelles opérations)
  const qui = operateursValides(db, f.operateurs);
  if (qui.length) r.spec.operateurs = qui;
  else if (!old && (db.settings || {}).operateurObligatoire) return err('Indiquez qui a réalisé l’opération (opérateur).', 'operateurs');
  // 0.74.0-alpha.1 : entrée rattachée à un lot existant — caractéristiques du lot (stade, couleur, codification comprise) reprises en dernier
  if (type === 'reprise' && !old && r.spec.lotPartage) { const t = (db.ops || []).find((o) => o && o.id === r.spec.lotPartage); if (t) r.spec = repriseRattacherSpec(db, r.spec, { lot: { id: r.spec.lotId }, tete: t }); }
  return r;
}
function buildSpec0(type, f, db, Rd, old) {
  if (!isoOK(f.date)) return err('Choisissez une date.', 'date');
  const base = { type, date: f.date, notes: f.notes || '', ...(['froid', 'tirage', 'degorgement', 'intrant', 'suivi', 'assemblage', 'jaugeage', 'sortie'].includes(type) && Array.isArray(f.equipementIds) && f.equipementIds.length ? { equipementIds: f.equipementIds } : {}) }; // 0.115.0-alpha.1
  const own = old ? uniq([...opCreates(old).lots, ...(old.type === 'reprise' && old.lotPartage && old.lotId ? [old.lotId] : [])]) : []; // 0.74.0-alpha.1 : contenant d'un lot réparti corrigé (son code n'est pas « déjà pris »)
  const needPortion = () => (!f.portionId ? 'Choisissez la cuve concernée.' : null);
  switch (type) {
    case 'apport':
      if (!f.cepageId) return err('Choisissez le cépage.', 'cepageId'); if (!(num(f.kg) > 0)) return err('Indiquez le poids de raisin (kg).', 'kg');
      if (f.heurePesee && !heureOK(f.heurePesee)) return err('Heure de la pesée invalide (hh:mm).', 'heurePesee');
      // registre des pesées (0.24.0-alpha.1) : n°, heure et validation gardés (l'onglet Pressoir les gère)
      // 0.71.0-alpha.1 : pesée en complantation (cépages de la parcelle vendangés ensemble)
      const cplF = Array.isArray(f.complantation) && f.complantation.length ? complantationNorm(db, f.complantation) : [];
      return { spec: { ...base, cepageId: cplF.length && !cplF.includes(f.cepageId) ? cplF[0] : f.cepageId, ...(Array.isArray(f.complantation) ? { complantation: cplF } : {}), kg: num(f.kg), qualifId: f.qualifId, apporteurId: f.apporteurId || '', cruId: f.cruId || '', parcelleId: f.parcelleId || '', ref: String(f.ref || '').trim(),
        ...(f.heurePesee || (old && old.pesee) ? { pesee: { ...((old && old.pesee) || {}), ...(f.heurePesee ? { heure: f.heurePesee } : {}) } } : {}) } };
    case 'entree_mout': {
      const persoMout = formulaireDe(db, 'entree_mout').perso; const lines = []; const PF = moutOnglets(f); const multi = PF.length > 1; const JC = []; const dejaCuve = {}; const LI = []; // LI (0.198.0-alpha.1, audit E-m4) : rang de chaque moût gardé dans le formulaire
      for (let i = 0; i < (f.entrees || []).length; i += 1) {
        const e = f.entrees[i]; const n = i + 1; const ds = (e.dests || []).filter((d) => num(d.volL) > 0);
        if (!ds.length) continue; // ligne sans volume : ignorée
        if (ds.some((d) => !d.contenantId)) return err(`Moût ${n} : choisissez la cuve de destination de chaque volume.`, `entrees.${i}`);
        if (!e.cepageId) return err(`Moût ${n} : choisissez le cépage.`, `entrees.${i}.cepageId`);
        if (!e.fractionId) return err(`Moût ${n} : choisissez la fraction (cuvée, taille, rebêche…).`, `entrees.${i}.fractionId`);
        const m = {}; ds.forEach((d) => { m[d.contenantId] = (m[d.contenantId] || 0) + num(d.volL); });
        const dests = Object.keys(m).map((k) => ({ contenantId: k, volL: r2(m[k]) }));
        // partenaires du compartiment (plusieurs possibles) : parts en % toutes renseignées (total 100) ou aucune (parts égales)
        const aps = (e.apporteurs || []).filter((a) => a && a.id && (db.apporteurs || []).some((x) => x.id === a.id)).filter((a, k, t) => t.findIndex((y) => y.id === a.id) === k);
        const pcts = aps.map((a) => (hasNum(a.pct) ? num(a.pct) : null));
        if (pcts.some((p) => p != null) && (pcts.some((p) => p == null || p <= 0) || Math.abs(sum(pcts) - 100) > 0.5)) return err(`Moût ${n} : les parts des partenaires doivent être toutes renseignées et totaliser 100 % (ou laissez-les vides : parts égales).`, `entrees.${i}.apporteurs`);
        const an = {}; Object.keys(e.analyses || {}).forEach((k) => { if (hasNum(e.analyses[k])) an[k] = num(e.analyses[k]); });
        LI.push(i); const numLot = String(e.numLot || '').trim(); const tab = PF.find((p) => p.id === moutOngletDe(PF, e)) || PF[0];
        if (!aps.length && tab.apporteurId && multi) aps.push({ id: tab.apporteurId, pct: '' }); // partenaire de l'onglet, écrit dans le moût (lu aussi par les versions antérieures)
        lines.push({ couleur: e.couleur || moutLigneCouleur(db, e), parcelleId: e.parcelleId || '', compartiment: String(e.compartiment || '').trim(), cepageId: e.cepageId, fractionId: e.fractionId, cruId: e.cruId || '', qualifId: e.qualifId || 'conv', millesime: String(e.millesime || '').trim() || String(f.millesime || '').trim() || String(yearOf(f.date)),
          apporteurId: (aps[0] || {}).id || tab.apporteurId || f.apporteurId || '', ...(aps.length ? { apporteurs: aps.map((a, k) => ({ id: a.id, ...(pcts[k] != null ? { pct: pcts[k] } : {}) })) } : {}), ...(numLot ? { numLot } : {}), ...(numLot && codifMoutTrace(e) ? { codif: codifMoutTrace(e) } : {}), ...(Object.keys(an).length ? { analyses: an, ...(e.echantillonId ? { echantillonId: e.echantillonId } : {}) /* 0.196.0-alpha.1 */ } : {}), ...(() => { const ch = ligneChampsValeurs(persoMout, e, e.champsAv); return ch.length ? { champs: ch } : {}; })() /* 0.179.0-alpha.1 : champs ajoutés de ce moût */, volL: r2(sum(dests, (d) => d.volL)), dests, ...(multi ? { partId: tab.id } : {}) });
        // volume mesuré en cuve à l'épalement (hauteur ou creux après réception) : gardé avec l'opération (op.jaugesCuves)
        const ln = lines[lines.length - 1];
        ds.forEach((d) => { const b = hasNum(d.hauteur) ? baremeDe(db, d.contenantId) : null; const avant = moutStockCuve(Rd, d.contenantId) + (dejaCuve[d.contenantId] || 0); dejaCuve[d.contenantId] = (dejaCuve[d.contenantId] || 0) + num(d.volL); if (!b) return; const r = jaugeEntreeCuve(b, d.hauteur, avant);
          if (r) { const x = JC.find((y) => y.cle === cleLigne(ln) && y.contenantId === d.contenantId); const m = { cle: cleLigne(ln), contenantId: d.contenantId, mesure: b.mesure === 'creux' ? 'creux' : 'hauteur', apres: num(d.hauteur), volAvant: r2(r.avant), volL: r2(r.v), baremeId: b.id }; if (x) Object.assign(x, m); else JC.push(m); } });
      }
      // 0.58.0-alpha.1 : n° de moût codifié (règle « Lots de moûts reçus ») — déjà pris dans une autre entrée : refusé selon la règle
      if (codifActif(db, 'mout_recu', f.date) && codifUnicite(db, 'mout_recu', f.date) === 'refus') { const k = lines.findIndex((l) => l.numLot && codifMoutPris(db, l.numLot, old)); if (k >= 0) return err(`Le n° de lot « ${lines[k].numLot} » existe déjà dans une autre entrée de moûts.`, `entrees.${LI[k]}.numLot`); }
      const nums = lines.map((l) => norm(l.numLot || '')).filter(Boolean);
      if (new Set(nums).size !== nums.length) return err('Deux moûts ont le même n° de lot : chaque compartiment reçu doit avoir son propre numéro.', `entrees.${LI[lines.findIndex((l, k) => l.numLot && lines.findIndex((y) => norm(y.numLot || '') === norm(l.numLot)) < k)]}.numLot`);
      if (!lines.length) return err('Ajoutez au moins un moût reçu : cépage, fraction, volume et cuve de destination.', 'entrees.0.dests');
      const plan = moutPlan(db, { ...f, entrees: lines }, own);
      if (plan.some((t) => !t.code)) return err('Indiquez le code de chaque lot créé (un par cuve).', 'code');
      const codes = plan.map((t) => t.code);
      if (new Set(codes.map((c) => norm(c).trim())).size !== codes.length) return err('Chaque cuve de destination doit recevoir un code de lot différent.', 'code');
      const tk = codes.find((c) => codePris(db, 'mout', f.date, c, own)); if (tk) return err(`Le code de lot « ${tk} » existe déjà.`, 'code');
      // onglets gardés : ceux qui ont un moût, un partenaire ou un n° de bon ; op.apporteurId et op.ref restent remplis pour les versions antérieures
      const PG = PF.filter((p, k) => k === 0 || p.apporteurId || String(p.ref || '').trim() || lines.some((l) => l.partId === p.id));
      const parts = PG.length > 1 ? { partenaires: PG.map((p) => ({ id: p.id, apporteurId: p.apporteurId || '', ref: String(p.ref || '').trim(), lignes: lines.filter((l) => l.partId === p.id).map(cleLigne) })) } : {};
      if (PG.length < 2) lines.forEach((l) => { delete l.partId; });
      const refs = uniq(PG.map((p) => String(p.ref || '').trim()).filter(Boolean));
      return { spec: { ...base, apporteurId: PG[0].apporteurId || f.apporteurId || (lines[0] || {}).apporteurId || '', ref: refs.join(' / '), immat: String(f.immat || '').trim().toUpperCase(), millesime: f.millesime || String(yearOf(f.date)), entrees: lines, lots: plan.map((t) => ({ contenantId: t.contenantId, code: t.code, designation: t.designation })),
        analyseModele: moutModeleImpose(db).id, ...parts, ...(JC.length ? { jaugesCuves: JC } : {}) } }; // modèle d'analyse imposé « Moût · Débourbage » (0.34.0-alpha.1) ; copie des compartiments (entreesExtra) : faite par opSave
    }
    case 'pressurage': {
      const charges = f.charges.filter((c) => c.apportId && num(c.kg) > 0).map((c) => ({ apportId: c.apportId, kg: num(c.kg) }));
      const code = String(f.code).trim();
      if (!charges.length) return err('Sélectionnez au moins un apport de vendange pressé.', 'charges');
      if (!code) return err('Le code du lot parent (pressée) est obligatoire.');
      const fractions = Object.keys(f.frac).map((fid) => fracDef(db, fid) || { id: fid, suffix: fid }).map((fr) => ({ fractionId: fr.id, volL: num(f.frac[fr.id].volL), contenantId: f.frac[fr.id].contenantId, code: (f.frac[fr.id].code || '').trim() || pressFractionAuto(db, f, fr, code, Rd) })).filter((x) => x.volL > 0);
      if (!fractions.length) return err('Indiquez le volume d’au moins une fraction (cuvée, taille, rebêche).');
      if (fractions.some((x) => !x.contenantId)) return err('Choisissez un contenant pour chaque fraction renseignée.');
      const codes = [code, ...fractions.map((x) => x.code)];
      if (new Set(codes.map(norm)).size !== codes.length) return err('Les codes de lots de cette pressée doivent être différents.');
      const t = codes.find((c, k) => codePris(db, k ? 'fraction' : 'marc', f.date, c, own)); if (t) return err(`Le code de lot « ${t} » existe déjà.`);
      if (f.heureDebut && !heureOK(f.heureDebut)) return err('Heure du début du pressurage invalide (hh:mm).', 'heureDebut');
      return { spec: { ...base, equipementId: f.equipementId, charges, parentSpec: { code, designation: f.designation.trim() || code, millesime: f.millesime || String(yearOf(f.date)), qualifId: f.qualifId }, fractions,
        ...(f.heureDebut || (old && old.marc) ? { marc: { ...((old && old.marc) || {}), ...(f.heureDebut ? { heureDebut: f.heureDebut } : {}) } } : {}) } }; // carnet de pressoir (0.24.0-alpha.1)
    }
    case 'debourbage': case 'soutirage': case 'transfert': {
      const e = needPortion(); if (e) return err(e, 'portionId');
      if (!f.destId) return err('Choisissez le contenant de destination.', 'destId'); if (!(num(f.volL) > 0)) return err('Indiquez le volume transféré (hL).', 'volL');
      return { spec: { ...base, portionId: f.portionId, volL: num(f.volL), destId: f.destId, pertes: cleanPertes(f.pertes), lignes: cleanLignes(f.lignes), equipementIds: f.equipementIds } };
    }
    case 'intrant': {
      const e = needPortion(); if (e) return err(e, 'portionId');
      const lignes = cleanLignes(f.lignes), prepUses = cleanPrepUses(f.prepUses);
      if (!lignes.length && !prepUses.length) return err('Ajoutez au moins un intrant (produit + quantité) ou une préparation.', 'lignes');
      return { spec: { ...base, portionId: f.portionId, lignes, prepUses, motif: f.motif } };
    }
    case 'suivi': { const e = needPortion(); if (e) return err(e, 'portionId'); const dl = densiteLire(f.densite); if (!dl.ok && !(old && num(old.densite) === num(f.densite))) return err(densiteRefus(f.densite), 'densite'); /* 0.198.0-alpha.1 (audit E-M1) */ return { spec: { ...base, portionId: f.portionId, lignes: cleanLignes(f.lignes), prepUses: cleanPrepUses(f.prepUses), motif: String(f.motif || '').trim(), tempC: hasNum(f.tempC) ? num(f.tempC) : null, densite: hasNum(f.densite) ? dl.valeur : null } }; }
    case 'sortie': { const e = needPortion(); if (e) return err(e, 'portionId'); if (!(num(f.volL) > 0)) return err('Indiquez le volume sorti (hL).', 'volL'); const p = Rd.portions[f.portionId]; if (p && num(f.volL) > p.vol + 0.5) return err(`Volume supérieur au stock de la cuve (${fmtL(p.vol)}).`, 'volL');
      return { spec: { ...base, portionId: f.portionId, volL: num(f.volL), motif: String(f.motif || '').trim(), destinataire: String(f.destinataire || '').trim(), ref: String(f.ref || '').trim(), ...(f.titreId ? { titreId: f.titreId } : {}) } }; }
    case 'froid': { const e = needPortion(); if (e) return err(e, 'portionId'); const ev = envoiSpec(f, Rd); if (ev.error) return err(ev.error, ev.champ); return { spec: { ...base, portionId: f.portionId, tempC: hasNum(f.tempC) ? num(f.tempC) : null, jours: hasNum(f.jours) ? num(f.jours) : null, lignes: cleanLignes(f.lignes), envoi: ev.envoi } }; }
    case 'filtration': { const e = needPortion(); if (e) return err(e, 'portionId'); const ev = envoiSpec(f, Rd); if (ev.error) return err(ev.error, ev.champ); return { spec: { ...base, portionId: f.portionId, methodeId: f.methodeId, equipementIds: f.equipementIds, lignes: cleanLignes(f.lignes), pertes: cleanPertes(f.pertes), envoi: ev.envoi } }; }
    case 'jaugeage': { const e = needPortion(); if (e) return err(e, 'portionId'); if (!hasNum(f.volMesure) || num(f.volMesure) < 0) return err('Indiquez le volume mesuré (hL).', 'volMesure'); return { spec: { ...base, portionId: f.portionId, volMesure: num(f.volMesure), typeId: f.typeId, ...(hasNum(f.hauteurMesure) ? { hauteurMesure: num(f.hauteurMesure), baremeId: f.baremeId || '', mesureJauge: f.mesureJauge || 'hauteur' } : {}) } }; }
    case 'assemblage': {
      const sources = f.sources.filter((s) => s.portionId && num(s.volL) > 0).map((s) => ({ portionId: s.portionId, lotId: (Rd.portions[s.portionId] || {}).lotId, volL: num(s.volL) }));
      if (sources.length < 1) return err('Sélectionnez au moins une cuve source avec un volume.', 'sources');
      if (sources.some((s) => !s.lotId)) return err('Une cuve source ne contient plus ce vin à cette date.', 'sources');
      if (!f.destId) return err('Choisissez le contenant de destination.', 'destId'); const code = String(f.code).trim(); if (!code) return err('Le code du lot résultant est obligatoire.', 'code');
      if (codePris(db, codifStadePourOp(db, 'assemblage', f) || 'assemblage', f.date, code, own)) return err(`Le code de lot « ${code} » existe déjà.`, 'code');
      const dx = f.mixtion ? mixtionDensites(db, f.densBase, f.densMix, old) : null; if (dx && !dx.ok) return err(dx.msg, dx.champ); // 0.203.0-alpha.1 (audit L4-08)
      const mx = f.mixtion ? { mixtion: true, ...(f.cuveeId ? { cuveeId: f.cuveeId } : {}), ...(f.chantierId ? { chantierId: f.chantierId } : {}), prepUses: cleanPrepUses(f.prepUses), ...(dx.base !== null ? { densBase: dx.base } : {}), ...(dx.mix !== null ? { densMix: dx.mix } : {}), ...(hasNum(f.pointGL) ? { pointGL: num(f.pointGL) } : {}) } : {}; // cuve de mixtion (0.42.0-alpha.2)
      if (f.mixtion && !mx.prepUses.length) return err('Cuve de mixtion : indiquez la liqueur et le levain versés.', 'prepUses');
      const rp = repartitionSpec(f); if (rp.error) return err(rp.error, rp.champ); // 0.102.0-alpha.1 : assemblage réparti dans d'autres cuves
      return { spec: { ...base, sources, destId: f.destId, repartition: rp.repartition, pertes: cleanPertes(f.pertes), lignes: cleanLignes(f.lignes), ...mx, lotSpec: { code, designation: f.designation.trim() || code, millesime: millesimeSaisi(f.millesime) || String(yearOf(f.date)), type: f.ltype } } };
    }
    case 'etape': {
      if (!f.lotId) return err('Choisissez le lot.', 'lotId'); const lot = Rd.lots[f.lotId] || {};
      // 0.103.0-alpha.1 : lot en bouteilles — l'étape porte sur un nombre de bouteilles (format, état, emplacements) ; une étape de cave du
      // catalogue (poignettage, contrôle, déplacement) n'a pas à changer de stade
      const tb = (Rd.tir || {})[f.lotId]; const bt = tb && tb.nb > 0 ? btChampsSpec(f, true) : {}; const cave = !!(tb && tb.nb > 0) && (opDef(db, f.sousType || '') || {}).groupe === OP_GROUPE_BOUTEILLES;
      if (tb && tb.nb > 0 && hasNum(f.nb) && (!(num(f.nb) > 0) || Math.round(num(f.nb)) !== num(f.nb))) return err('Indiquez un nombre entier de flacons.', 'nb');
      const ns = f.newStade && (f.newStade !== lot.stade || (tb && tb.nb > 0 && btTas(tb).some((c) => c.stade !== f.newStade))) ? f.newStade : ''; const nc = f.couleur && f.couleur !== lot.couleur ? f.couleur : ''; const nt = f.newType && f.newType !== lot.type ? f.newType : '';
      // 0.146.0-alpha.1 : rangement des flacons (sur pupitre, en caisses : caisses × flacons = flacons concernés)
      const fmt1 = tb && tirRestants(tb).length === 1 ? tirRestants(tb)[0].format : ''; const rn = tb && tb.nb > 0 ? btRangementNorm(db, f.rangement, { format: f.format || fmt1 }) : { rangement: null }; if (rn.msg) return err(rn.msg, rn.champ);
      if (rn.rangement && rn.rangement.mode === 'caisse' && !hasNum(f.nb)) bt.nb = btRangementFlacons(rn.rangement);
      if (tb && tb.nb > 0) { const rc = btRangementControle(db, rn.rangement, bt.nb, f.sousType); if (rc) return err(rc.msg, rc.champ); }
      if (!ns && !nc && !nt && !bt.versPlace && !rn.rangement && (!cave || f.newStade)) return err(tb && tb.nb > 0 && f.newStade ? `Ces flacons sont déjà au stade « ${stadeLabel(db, f.newStade)} ».` : 'Choisissez un nouveau stade (ou une autre couleur, une autre nature).', tb && tb.nb > 0 && f.newStade ? 'nb' : 'vin');
      if (['deplacement_bouteilles', 'mise_gyropalette'].includes((opDef(db, f.sousType || '') || {}).id) && !bt.versPlace) return err('Choisissez l’emplacement de destination.', 'versPlace');
      if ((opDef(db, f.sousType || '') || {}).id === 'mise_gyropalette' && tb && tb.nb > 0) bt.deRang = 'caisse'; // 0.146.0-alpha.1 : ce sont les caisses de remuage qui vont en gyropalette
      return { spec: { ...base, lotId: f.lotId, ...(ns ? { newStade: ns } : {}), ...(nc ? { couleur: nc } : {}), ...(nt ? { newType: nt } : {}), ...bt, ...(rn.rangement ? { rangement: rn.rangement } : {}) } };
    }
    case 'reprise': {
      const code = String(f.code).trim(); if (!code) return err('Le code du lot repris est obligatoire.', 'code');
      const ratt = !old && f.kind !== 'bouteilles' ? repriseLotRattachable(db, code, f.date, codifStadePourOp(db, 'reprise', f)) : null; // 0.74.0-alpha.1 : lot existant divisé en plusieurs cuves
      if (!ratt && codePris(db, codifStadePourOp(db, 'reprise', f), f.date, code, own)) return err(`Le code de lot « ${code} » existe déjà.`, 'code');
      const cepages = {}; Object.keys(f.cepages || {}).forEach((k) => { if (num(f.cepages[k]) > 0) cepages[k] = num(f.cepages[k]); });
      const crus = {}; (f.crus || []).forEach((x) => { if (x.cruId) crus[x.cruId] = (crus[x.cruId] || 0) + (num(x.pct) > 0 ? num(x.pct) : 1); });
      const lotSpec = { code, designation: f.designation.trim() || code, millesime: millesimeSaisi(f.millesime) || 'NV', type: f.kind === 'bouteilles' ? 'cuvee_tirage' : f.ltype, qualifId: f.qualifId, cepages, crus, echelle: Object.keys(crus).length ? '' : (f.echelle || '') };
      const vendeur = f.apporteurId && (db.apporteurs || []).some((a) => a.id === f.apporteurId) ? { apporteurId: f.apporteurId } : {};
      if (receptionOrigineDe({ origine: f.origine, sousType: f.sousType }) === 'achat' && !vendeur.apporteurId) return err('Choisissez le partenaire qui vend ou livre le vin.', 'apporteurId');
      if (f.kind === 'bouteilles') { // 0.105.0-alpha.1 : flacons reçus — une ligne par format et par état (sur lattes, sur pointes, dégorgés, mis)
        const fl = receptionFlaconsNorm(db, Array.isArray(f.flacons) ? f.flacons : [{ format: 'bouteille', nb: f.nbBouteilles, etat: 'lattes' }]); if (fl.msg) return err(fl.msg, fl.champ);
        const rc = receptionFiniControle(db, old, fl.flacons); if (rc) return err(rc.msg, rc.champ);
        const e = receptionFiniEtat(fl.flacons); const FI = {}; if (e === 'degorges' && hasNum(f.finiDosage)) { const d = num(f.finiDosage); if (d < 0 || d > 150) return err('Dosage entre 0 et 150 g/L.', 'finiDosage'); FI.dosageGL = d; }
        if (e === 'mis' && f.finiDdm) { if (!isoValide(f.finiDdm)) return err('Date de durabilité minimale invalide.', 'finiDdm'); FI.ddm = f.finiDdm; }
        return { spec: { ...base, stade: receptionStadeLot(db, fl.flacons), ...(CAT_CLES[f.categorie] ? { categorie: f.categorie } : {}), flacons: fl.flacons, ...receptionCompat(fl.flacons), volL: 0, lotSpec: { ...lotSpec, type: receptionTypeLot(fl.flacons) }, ...vendeur, ...(f.placeId && receptionSurLattes(fl.flacons).length ? { placeId: f.placeId } : {}), ...(Object.keys(FI).length ? { fini: FI } : {}) } }; }
      if (!f.contenantId) return err('Choisissez le contenant.', 'contenantId'); if (!(num(f.volL) > 0)) return err('Indiquez le volume (hL).', 'volL');
      const sp = { ...base, ...(CAT_CLES[f.categorie] ? { categorie: f.categorie } : {}), contenantId: f.contenantId, volL: num(f.volL), lotSpec, ...vendeur };
      return { spec: ratt ? repriseRattacherSpec(db, sp, ratt) : sp };
    }
    case 'preparation': {
      const code = String(f.code).trim(); if (!code) return err('Le code de la préparation est obligatoire.', 'code'); if (!(num(f.volL) > 0)) return err('Indiquez le volume préparé (hL).', 'volL');
      if (f.sourcePortionId && !(num(f.sourceVolL) > 0)) return err('Indiquez le volume de vin prélevé (ou retirez la cuve source).', 'source');
      const pu = cleanPrepUses(f.prepUses || []); const eau = hasNum(f.eauL) ? num(f.eauL) : 0; if (eau < 0) return err('Volume d’eau invalide.', 'eauL');
      if (num(f.sourceVolL) * (f.sourcePortionId ? 1 : 0) + eau + sum(pu, (u) => u.volL) > num(f.volL) + 0.5) return err('Le vin, l’eau et la liqueur ajoutés dépassent le volume préparé.', 'volL');
      const fo = liqEstType(f.ptype) && f.fonte ? liqueurFonteSpec(f.fonte) : null; // 0.109.0-alpha.1 : titre gardé pour toutes les liqueurs
      if (f.contenantId && !liqEstType(f.ptype)) return err('Seule une liqueur se stocke en cuve.', 'contenantId');
      if (fo && f.ptype === 'liqueur_exp') { const tl = liqTavLiqueur(f.sourcePortionId && num(f.sourceVolL) > 0 ? num(f.sourceVolL) : fo.vinL, fo.tavVin, num(f.volL)); if (tl != null) fo.tavLiqueur = tl; else delete fo.tavLiqueur; } // 0.110.0-alpha.1 : TAV de la liqueur d'expédition
      const lsuc = liqEstType(f.ptype) && fo ? (fo.base === 'mcr' ? liqLigneMcr(db, fo) : liqLigneSucre(db, fo)) : null; if (lsuc && lsuc.erreur) return err(lsuc.erreur, 'sucre');
      const pd = piedSpec(f.ptype, f.pied); if (!pd.ok) return err(pd.msg, 'protocole'); // 0.69.0-alpha.1 : protocole du pied de cuve
      return { spec: { ...base, ptype: f.ptype, qualifId: f.qualifId, code, volL: num(f.volL), sourcePortionId: f.sourcePortionId || '', sourceVolL: f.sourcePortionId ? num(f.sourceVolL) : 0, lignes: [...(lsuc && lsuc.ligne ? [lsuc.ligne] : []), ...cleanLignes(f.lignes)], ...(liqEstType(f.ptype) && f.contenantId ? { contenantId: f.contenantId } : {}),
        ...(eau > 0 ? { eauL: eau } : {}), ...(pu.length ? { prepUses: pu } : {}), ...(fo ? { fonte: fo } : {}), ...(pd.pied ? { pied: pd.pied } : {}), ...(f.levainPlan || (old && old.levainPlan) ? { levainPlan: f.levainPlan || old.levainPlan } : {}) } };
    }
    case 'tirage': {
      const sources = f.sources.filter((s) => s.portionId && num(s.volL) > 0).map((s) => ({ portionId: s.portionId, lotId: (Rd.portions[s.portionId] || {}).lotId, volL: num(s.volL) }));
      if (!sources.length) return err('Sélectionnez le vin de base (cuve + volume).', 'sources'); if (sources.some((s) => !s.lotId)) return err('Une cuve source ne contient plus ce vin à cette date.', 'sources');
      const formats = (f.formats || []).filter((x) => num(x.nb) > 0).map((x) => ({ format: x.format || 'bouteille', nb: Math.round(num(x.nb)), L: (tirageFormat(x.format) || {}).L || num(f.volBouteilleL) || 0.75 })); // 0.42.0-alpha.2
      const compat = formats.length ? tirageFormatsCompat(formats) : { nbBouteilles: num(f.nbBouteilles), volBouteilleL: num(f.volBouteilleL) || 0.75 };
      if (!(compat.nbBouteilles > 0)) return err('Indiquez le nombre de flacons tirés.', 'formats'); const code = String(f.code).trim(); if (!code) return err('Le code du lot de tirage est obligatoire.', 'code');
      if (f.chantierId && !chantierTirage(db, f.chantierId)) return err('Chantier introuvable.', 'chantierId'); if (hasNum(f.casse) && num(f.casse) < 0) return err('Casse invalide.', 'casse');
      const pres = f.mode === TIRAGE_MODE_PRESTA ? tiragePrestaSpec(db, Rd, { fournisseurId: f.prestataireId, liqueurL: f.prestaLiqueurL, sources, prepUses: cleanPrepUses(f.prepUses) }) : null; if (pres && pres.msg) return err(pres.msg, pres.champ); // 0.200.0-alpha.1
      if (!pres) { const ctl = tirageModeControle(db, Rd, { mode: f.mode, sources, prepUses: cleanPrepUses(f.prepUses) }); if (ctl) return err(ctl); }
      if (codePris(db, 'tirage', f.date, code, own)) return err(`Le code de lot « ${code} » existe déjà.`, 'code');
      const dx = mixtionDensites(db, f.densBase, f.densMix, old); if (!dx.ok) return err(dx.msg, dx.champ); const sucre = dx.sucreGL; // 0.203.0-alpha.1 (audit L4-08)
      const pompe = f.mode === 'pompe' && f.pompe ? tiragePompeSpec(f.pompe) : null;
      const fo = tirageFournituresSpec(db, f.fournitures, { formats, casse: num(f.casse) }); // 0.42.0-alpha.3 : fournitures (trace) et quantités décomptées
      const rnT = btRangementNorm(db, f.rangement, { format: formats.length === 1 ? formats[0].format : '' }); if (rnT.msg) return err(rnT.msg, rnT.champ); // 0.146.0-alpha.1 : flacons tirés mis en caisses
      { const rc = btRangementControle(db, rnT.rangement, compat.nbBouteilles, '', formats); if (rc) return err(rc.msg, rc.champ); }
      return { spec: { ...base, ...(f.categorie === 'petillant' ? { categorie: 'petillant' } : {}), sources, ...(f.placeId ? { placeId: f.placeId } : {}), ...(rnT.rangement ? { rangement: rnT.rangement } : {}), prepUses: cleanPrepUses(f.prepUses), lignes: [...cleanLignes(f.lignes), ...fo.lignes], ...(fo.fournitures.length ? { fournitures: fo.fournitures } : {}), ...(f.consommables !== undefined ? { consommables: f.consommables } : {}), nbBouteilles: compat.nbBouteilles, volBouteilleL: compat.volBouteilleL, ...(formats.length ? { formats } : {}), ...(pres ? { prestation: pres.prestation } : f.mode ? { mode: f.mode } : {}), ...(f.chantierId ? { chantierId: f.chantierId } : {}), ...(f.cuveeId && f.chantierId ? { cuveeId: f.cuveeId } : {}), ...(num(f.casse) > 0 ? { casse: Math.round(num(f.casse)) } : {}), ...(hasNum(f.pointGL) ? { pointGL: num(f.pointGL) } : {}), ...(pompe ? { pompe } : {}), densBase: dx.base, densMix: dx.mix, sucreGL: sucre, lotSpec: { code, designation: f.designation.trim() || code, millesime: millesimeSaisi(f.millesime) || String(yearOf(f.date)), ...(typeof f.millesimeRevendique === 'boolean' ? { millesimeRevendique: f.millesimeRevendique } : {}) } } }; // 0.58.0-alpha.2 : millésime revendiqué (case)
    }
    case 'degorgement': {
      if (!f.sourceLotId) return err('Choisissez le lot de tirage à dégorger.', 'sourceLotId'); if (!(num(f.nb) > 0)) return err((f.sousType || '') === SANS_DEGORGEMENT ? 'Indiquez le nombre de flacons.' : 'Indiquez le nombre de flacons dégorgés.', 'nb');
      const vers = (f.sousType || '') === TRANSVASAGE_SOUS_TYPE && f.versFiniId ? finiDe(db, f.versFiniId) || { id: f.versFiniId } : null; // 0.165.0-alpha.1 : flacons versés dans un lot fini existant
      const code = String(f.code).trim(); if (!code && !vers) return err('Le code du lot fini est obligatoire.', 'code');
      if (!vers && codifUnicite(db, 'degorgement', f.date) === 'refus' && (db.lotsFinis || []).some((x) => norm(x.code) === norm(code) && !(old && x.id === old.lotFiniId))) return err(`Le code de lot fini « ${code} » existe déjà.`, 'code');
      const fd = degFormatChoix(Rd, f); if (fd.err) return err(fd.err, 'format'); // 0.88.0-alpha.1 (audit M-M5) : format des bouteilles dégorgées
      // 0.104.0-alpha.1 : bouteilles écartées par motif, liqueur par bouteille, transvasage (flacons d'arrivée)
      const ec = btEcartsNorm(f.ecartees); if (ec.msg) return err(ec.msg, ec.champ); const lq = degLiqueurNorm({ titreGL: f.liqueurTitre, mlCol: f.liqueurMl, residuelGL: f.liqueurResiduel }); if (lq.msg) return err(lq.msg, lq.champ);
      let tvs = null; if ((f.sousType || '') === TRANSVASAGE_SOUS_TYPE) { const t0 = (Rd.tir || {})[f.sourceLotId]; const fm0 = tirFormatDe(t0, (fd.spec || {}).format || f.format); const Ls = tirFormatL(t0, fm0, (fd.spec || {}).volBouteilleL, (Rd.tirVol || {})[f.sourceLotId]);
        const tv = transvasageSpec(f.transvasage || {}, num(f.nb) * Ls, sum(cleanPrepUses(f.prepUses), (u) => num(u.volL))); if (tv.msg) return err(tv.msg, tv.champ); tvs = tv.transvasage; }
      return { spec: { ...base, sourceLotId: f.sourceLotId, nb: num(f.nb), ...fd.spec, ...(f.dePlace ? { dePlace: f.dePlace } : {}), ...btDeRangChamp(f.deRangChoix), ...(ec.ecartees.length ? { ecartees: ec.ecartees } : {}), ...(lq.liqueur ? { liqueur: lq.liqueur } : {}), ...(tvs ? { transvasage: tvs } : {}), ...(f.finiPlaceId && !vers ? { finiPlaceId: f.finiPlaceId } : {}), ...(f.depot && (f.depot.recupId || f.depot.envoiDist) ? { depot: { ...f.depot, volL: num(f.depot.volL) } } : {}), prepUses: cleanPrepUses(f.prepUses), lignes: cleanLignes(f.lignes), ...(vers ? { versFiniId: vers.id, versFiniSpec: { code: vers.code || '', designation: vers.designation || '', dosageGL: hasNum(f.dosageGL) ? num(f.dosageGL) : null } } : { lotFiniSpec: { code, designation: f.designation.trim() || code, dosageGL: hasNum(f.dosageGL) ? num(f.dosageGL) : null, ...(typeof f.millesimeRevendique === 'boolean' ? { millesimeRevendique: f.millesimeRevendique } : {}) } }) } };
    }
    case 'casse': { // 0.88.0-alpha.1 (audit M-M8) : bouteilles cassées sur lattes
      if (f.sourceKind === 'hab') { // 0.165.0-alpha.1 : flacons habillés ou en carton — comptés aussi sur leur lot fini d'origine (DRM)
        const h = habDe(db, f.habId); if (!h) return err('Choisissez le lot habillé ou la mise en carton.', 'habId'); const n = num(f.nb); if (!(n > 0) || Math.round(n) !== n) return err('Indiquez le nombre de flacons (nombre entier).', 'nb');
        const motif = String(f.motif || '').trim().slice(0, 200); const so = btSortieSpec(db, f, f.sousType || '');
        if (so && so.nature === 'vente' && !so.destinataireId && !motif) return err('Indiquez le destinataire (partenaire) ou précisez-le dans le motif.', 'sortieDestinataireId');
        const fi = habillageFini(db, h) || {}; const FF = (fi.formats || []).filter((x) => x && x.format); const fm = f.format || (FF.length === 1 ? FF[0].format : ''); if (FF.length > 1 && !fm) return err('Choisissez le format des flacons.', 'format');
        const ctl = habSortieControle(db, { habId: h.id, finiId: fi.id, nb: n, date: f.date }, old && old.id); if (ctl) return err(ctl.msg, ctl.champ);
        return { spec: { ...base, finiId: fi.id, habId: h.id, sourceLotId: '', nb: n, ...(fm ? { format: fm } : {}), ...(so ? { sortie: so } : {}), ...(motif ? { motif } : {}) } }; }
      if (f.sourceKind === 'fini' || (!f.sourceLotId && f.finiId)) { // 0.105.0-alpha.1 : sortie d'un lot fini (flacons dégorgés ou mis)
        if (!f.finiId) return err('Choisissez le lot fini.', 'finiId'); const n = num(f.nb); if (!(n > 0) || Math.round(n) !== n) return err('Indiquez le nombre de flacons (nombre entier).', 'nb');
        const motif = String(f.motif || '').trim().slice(0, 200); const so = btSortieSpec(db, f, f.sousType || '');
        if (so && so.nature === 'vente' && !so.destinataireId && !String(f.motif || '').trim()) return err('Indiquez le destinataire (partenaire) ou précisez-le dans le motif.', 'sortieDestinataireId');
        const fi = finiDe(db, f.finiId); const FF = ((fi && fi.formats) || []).filter((x) => x && x.format); const fm = f.format || (FF.length === 1 ? FF[0].format : ''); if (FF.length > 1 && !fm) return err('Choisissez le format des flacons.', 'format');
        const ctl = finiSortieControle(db, { finiId: f.finiId, nb: n, date: f.date }, old && old.id); if (ctl) return err(ctl.msg, ctl.champ);
        return { spec: { ...base, finiId: f.finiId, sourceLotId: '', nb: n, ...(fm ? { format: fm } : {}), ...(so ? { sortie: so } : {}), ...(motif ? { motif } : {}) } }; }
      if (!f.sourceLotId) return err('Choisissez le lot de flacons sur lattes.', 'sourceLotId'); const n = num(f.nb); if (!(n > 0) || Math.round(n) !== n) return err((opDef(db, f.sousType || '') || {}).sortie ? 'Indiquez le nombre de flacons (nombre entier).' : 'Indiquez le nombre de flacons cassés (nombre entier).', 'nb');
      const fd = degFormatChoix(Rd, f); if (fd.err) return err(fd.err, 'format'); const motif = String(f.motif || '').trim().slice(0, 200);
      const so = btSortieSpec(db, f, f.sousType || ''); // 0.103.0-alpha.1 : prélèvement, vente ou cession sur lattes ; état et emplacement d'origine
      if (so && so.nature === 'vente' && !so.destinataireId && !String(f.motif || '').trim()) return err('Indiquez le destinataire (partenaire) ou précisez-le dans le motif.', 'sortieDestinataireId');
      return { spec: { ...base, sourceLotId: f.sourceLotId, nb: n, ...fd.spec, ...(f.deStade ? { deStade: f.deStade } : {}), ...(f.dePlace ? { dePlace: f.dePlace } : {}), ...btDeRangChamp(f.deRangChoix), ...(so ? { sortie: so } : {}), ...(motif ? { motif } : {}) } };
    }
    default: return err('Type d’opération inconnu.');
  }
}
