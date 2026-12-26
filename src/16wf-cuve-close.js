/* ============ EFFERVESCENTS EN CUVE CLOSE (0.54.0-alpha.2) ============
   Prise de mousse en cuve close = opération « intrant » (liqueur de tirage et levain versés dans la cuve par op.prepUses, rejoués par
   toutes les versions), suivi (« suivi ») et arrêt (« froid ») avec la pression (bar), la température et la densité dans op.cuveClose ;
   puis mise isobarométrique dans le module Mise en bouteille (op.isobaro = { pression, temperature, dosageGL }, au niveau de l'opération), lot fini de type
   effervescent. Type de vin du Vignoble « cuve_close » (PROFIL_TYPES, 16o). Pression maximale indicative : à vérifier. */
const CUVE_CLOSE_OPS = { prise: 'prise_mousse_cuve', suivi: 'suivi_cuve_close', arret: 'arret_cuve_close' };
const CUVE_CLOSE_BASES = { prise: 'intrant', suivi: 'suivi', arret: 'froid' };
const CUVE_CLOSE_PRESSION_MAX = 12; // bar, borne de saisie
// 0.58.0-alpha.2 : tests rapides (appelés pour chaque lot par les plafonds de SO₂, la conformité, la DRM)
const CUVE_CLOSE_SOUS_TYPES = new Set(Object.values(CUVE_CLOSE_OPS));
const estCuveClose = (op) => !!op && CUVE_CLOSE_SOUS_TYPES.has(op.sousType);
const cuveCloseEtape = (op) => Object.keys(CUVE_CLOSE_OPS).find((k) => CUVE_CLOSE_OPS[k] === (op && op.sousType)) || '';
const lotEstCuveClose = (db, lotId) => (db.ops || []).some((o) => o && o.sousType === CUVE_CLOSE_OPS.prise && o.cuveClose && o.cuveClose.lotId === lotId);
function cuveCloseSave(db, s, etape, editId, opts) {
  if (!CUVE_CLOSE_OPS[etape]) return fail('Étape de cuve close inconnue.');
  const old = editId ? (db.ops || []).find((o) => o.id === editId) : null; if (editId && !(old && old.sousType === CUVE_CLOSE_OPS[etape])) return fail('Opération introuvable.');
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' });
  // 0.204.0-alpha.1 (audit L6c-04) : prise de mousse d'une partie d'un lot — sous-lot créé juste avant (16lb) ; il suit la date de la prise corrigée
  const opsAvant = db.ops.slice(); const lotsAvant = (db.lots || []).slice(); const sl = old && old.sousLotId ? db.ops.find((o) => o && o.id === old.sousLotId) : null;
  const annuler = (r) => { db.ops = opsAvant; db.lots = lotsAvant; return r; };
  if (sl && (sl.date !== s.date || (sl.heure || '') !== (s.heure || ''))) { const q = opSeqPour(db, s, old, [sl.id]); db.ops = db.ops.map((o) => (o === sl ? { ...sl, date: s.date, heure: s.heure || '', seq: opSeqAvant(db, s.date, q, [sl.id, old.id]) } : o)); }
  const R0 = replayAvant(db, { date: s.date, seq: opSeqPour(db, s, old) }, old ? [editId] : []); const p = R0.portions[s.portionId]; // 0.58.0-alpha.2 : état juste avant l'opération
  if (!p) return annuler(fail('Choisissez la cuve close.', { champ: 'portionId' }));
  const n = (k, a, b, msg) => { if (!hasNum(s[k]) || String(s[k]).trim() === '') return { v: null }; const v = num(s[k]); return v >= a && v <= b ? { v } : { err: fail(msg, { champ: k }) }; };
  const pr = n('pression', 0, CUVE_CLOSE_PRESSION_MAX, `Pression entre 0 et ${CUVE_CLOSE_PRESSION_MAX} bar.`); if (pr.err) return annuler(pr.err);
  const te = n('temp', -10, 40, 'Température entre −10 et 40 °C.'); if (te.err) return annuler(te.err);
  const de = n('densite', 0.95, 1.2, 'Densité invalide.'); if (de.err) return annuler(de.err);
  const pv = n('pressionVisee', 0, CUVE_CLOSE_PRESSION_MAX, `Pression visée entre 0 et ${CUVE_CLOSE_PRESSION_MAX} bar.`); if (pv.err) return annuler(pv.err);
  const pg = n('pointGL', 0, 60, 'Sucre ajouté entre 0 et 60 g/L.'); if (pg.err) return annuler(pg.err);
  const uses = etape === 'prise' ? (s.prepUses || []).filter((u) => u && u.prepId && num(u.volL) > 0).map((u) => ({ prepId: u.prepId, volL: num(u.volL) })) : [];
  if (etape === 'prise' && !uses.length) return annuler(fail('Indiquez la liqueur de tirage et le levain versés dans la cuve.', { champ: 'prepUses' }));
  if (etape !== 'prise' && pr.v === null && te.v === null && de.v === null) return annuler(fail('Indiquez au moins la pression, la température ou la densité.', { champ: 'pression' }));
  const cc = { lotId: p.lotId, ...(pr.v !== null ? { pression: pr.v } : {}), ...(te.v !== null ? { temp: te.v } : {}), ...(de.v !== null ? { densite: de.v } : {}), ...(pv.v !== null ? { pressionVisee: pv.v } : {}), ...(pg.v !== null ? { pointGL: pg.v } : {}) };
  const lib = { prise: 'Prise de mousse en cuve close', suivi: 'Suivi de la cuve close', arret: 'Arrêt de la prise de mousse' }[etape];
  const spec = { type: CUVE_CLOSE_BASES[etape], sousType: CUVE_CLOSE_OPS[etape], date: s.date, heure: s.heure || '', portionId: s.portionId, lignes: (s.lignes || []).filter((l) => l && l.produitId && num(l.qty) > 0), prepUses: uses, motif: lib,
    ...(te.v !== null ? { tempC: te.v } : {}), ...(de.v !== null ? { densite: de.v } : {}), cuveClose: cc, operateurs: Array.isArray(s.operateurs) ? s.operateurs : [], notes: String(s.notes || '').slice(0, 1000) };
  formPropreSpec(db, spec, CUVE_CLOSE_OPS[etape], formulaireTypePropre(CUVE_CLOSE_OPS[etape]), s, old); // 0.115.0-alpha.1 : champs personnalisés
  if (sl) spec.sousLotId = sl.id;
  if (!old && etape === 'prise' && s.sousLot !== false && catSousLotAutres(R0, s.portionId)) {
    const x = catSousLotCreer(db, R0, s, 'cuve_close'); if (!x.ok) return annuler(x);
    spec.portionId = x.portionId; spec.cuveClose = { ...cc, lotId: x.lotId }; spec.sousLotId = x.op.id;
  }
  const r = opSave(db, spec, editId, opts); return r.ok ? r : annuler(r);
}
// cuves closes : lots avec une prise de mousse, encore en cuve — dernier relevé, arrêtée ou non
function cuvesCloses(db, R) {
  const parLot = {}; (db.ops || []).filter(estCuveClose).slice().sort(byDate).forEach((o) => { const l = o.cuveClose && o.cuveClose.lotId; if (!l) return; (parLot[l] = parLot[l] || []).push(o); });
  return Object.keys(parLot).filter((l) => parLot[l].some((o) => o.sousType === CUVE_CLOSE_OPS.prise)).map((l) => {
    const ops = parLot[l]; const mes = ops.filter((o) => hasNum(o.cuveClose.pression)); const der = mes.length ? mes[mes.length - 1] : null; const prise = ops.find((o) => o.sousType === CUVE_CLOSE_OPS.prise);
    // 0.204.0-alpha.1 : la cuve de la prise de mousse d'abord (un lot peut être dans plusieurs cuves) ; partiel : le lot est aussi ailleurs
    const PP = (R && R.portions) || {}; const p0 = PP[prise.portionId]; const portion = p0 && p0.lotId === l && p0.vol > 0.5 ? p0 : Object.values(PP).find((p) => p.lotId === l && p.vol > 0.5) || null;
    return { partiel: !!(portion && catSousLotAutres(R, portion.id)), lotId: l, lot: (R && R.lots && R.lots[l]) || lotById(db, l), portion, prise, ops, pression: der ? der.cuveClose.pression : null, pressionLe: der ? der.date : '', pressionVisee: hasNum(prise.cuveClose.pressionVisee) ? prise.cuveClose.pressionVisee : null, arretee: ops.some((o) => o.sousType === CUVE_CLOSE_OPS.arret) };
  }).sort((a, b) => (a.prise.date < b.prise.date ? 1 : -1));
}
// mise isobarométrique (op.mise.isobaro) : contrôle des champs saisis
function miseIsobaroSpec(s) {
  const x = s && s.isobaro; if (!x || !x.actif) return { v: null };
  if (!(hasNum(x.pression) && num(x.pression) > 0 && num(x.pression) <= CUVE_CLOSE_PRESSION_MAX)) return { error: `Mise isobarométrique : pression entre 0 et ${CUVE_CLOSE_PRESSION_MAX} bar.`, champ: 'isobaro' };
  if (hasNum(x.temperature) && String(x.temperature).trim() !== '' && !(num(x.temperature) >= -10 && num(x.temperature) <= 30)) return { error: 'Mise isobarométrique : température entre −10 et 30 °C.', champ: 'isobaro' };
  if (hasNum(x.dosageGL) && String(x.dosageGL).trim() !== '' && !(num(x.dosageGL) >= 0 && num(x.dosageGL) <= 100)) return { error: 'Mise isobarométrique : dosage entre 0 et 100 g/L.', champ: 'isobaro' };
  return { v: { pression: num(x.pression), ...(hasNum(x.temperature) && String(x.temperature).trim() !== '' ? { temperature: num(x.temperature) } : {}), ...(hasNum(x.dosageGL) && String(x.dosageGL).trim() !== '' ? { dosageGL: num(x.dosageGL) } : {}) } };
}
const miseIsobaro = (op) => (op && (op.isobaro || (op.mise && op.mise.isobaro))) || null; // op.isobaro (0.54.0-alpha.2)
const estMiseIsobaro = (op) => !!miseIsobaro(op);
