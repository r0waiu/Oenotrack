/* ============ VENTE DE RAISINS (0.200.0-alpha.1) : raisins vendus à la récolte, jamais reçus en cave ============
   Opération du catalogue « vente_raisins » (Vendange & moûts), gardée sous la forme la plus sûre pour toutes les versions :
   { type: 'apport', sousType: 'vente_raisins', kg: 0, date, cepageId, complantation, qualifId, cruId, parcelleId, apporteurId: '', ref
     (n° de bon), notes, operateurs, venteRaisins { kg, acheteurId, appellationId } }
   - kg = 0 : une version antérieure y voit une pesée sans kilos ni numéro, donc rien à presser, à déclarer ou à compter ; elle garde le champ ;
   - ici, elle n'entre ni au registre des pesées (aucun numéro), ni dans les raisins disponibles, ni dans les reçus et les bilans ;
   - ses kilos comptent dans le rendement de la parcelle, la déclaration de récolte (ligne G) et l'eDR (kg vendus) ; aucun prix. */
const VENTE_RAISINS = 'vente_raisins';
const VENTE_RAISINS_KG_MAX = 1000000;
const estVenteRaisins = (o) => !!(o && o.type === 'apport' && o.sousType === VENTE_RAISINS && o.venteRaisins && typeof o.venteRaisins === 'object');
const venteRaisinsKg = (o) => (estVenteRaisins(o) ? num(o.venteRaisins.kg) : 0);
const ventesRaisins = (db) => (db.ops || []).filter(estVenteRaisins).sort(byDate);
const ventesRaisinsAnnee = (db, annee) => ventesRaisins(db).filter((o) => yearOf(o.date) === annee);
const venteAcheteur = (db, o) => (db.apporteurs || []).find((a) => a && a.id === ((o && o.venteRaisins) || {}).acheteurId) || null;
const venteAcheteurNom = (db, o) => (venteAcheteur(db, o) || {}).nom || '';
// kilos vendus d'une parcelle (rendement) entre deux dates
const ventesKgParcelle = (db, parcelleId, du, au) => sum((db.ops || []).filter((o) => estVenteRaisins(o) && o.parcelleId === parcelleId && (!du || o.date >= du) && (!au || o.date <= au)), venteRaisinsKg);
const venteAppellation = (db, o) => { const p = (db.parcelles || []).find((x) => x && x.id === o.parcelleId); return (o.venteRaisins || {}).appellationId || (p && p.appellationId) || drAppDuCru(db, o.cruId || (p && p.cruId)); };
// couleur du produit déclaré : Champagne et raisins blancs → blanc, sinon rouge (à corriger dans la déclaration si besoin)
const venteCouleur = (db, o, appId) => (edrAppChampagne(db, appId) || (!appId && cruRegionDe((db.crus || []).find((c) => c && c.id === o.cruId)) === 'champagne') || cepageEstBlanc(db, o.cepageId) ? 'blanc' : 'rouge');
const venteRaisinsVide = (db, date, moi) => { const A = ((db.lists || {}).appellations || []).filter((a) => a && !a.masque); return { date, parcelleId: '', cruId: '', cepageId: '', complantation: [], appellationId: A.length === 1 ? A[0].id : '', qualifId: 'conv', kg: '', acheteurId: '', ref: '', notes: '', operateurs: moi ? [moi] : [] }; };
const venteRaisinsVersForm = (o) => ({ date: o.date, parcelleId: o.parcelleId || '', cruId: o.cruId || '', cepageId: o.cepageId || '', complantation: apportComplante(o) ? apportCepages(o) : [], appellationId: (o.venteRaisins || {}).appellationId || '', qualifId: o.qualifId || 'conv', kg: String(venteRaisinsKg(o)), acheteurId: (o.venteRaisins || {}).acheteurId || '', ref: o.ref || '', notes: o.notes || '', operateurs: Array.isArray(o.operateurs) ? [...o.operateurs] : [] });
// contrôle et enregistrement ; refus sous le champ
function venteRaisinsSave(db, f, id, opts) {
  const old = id ? (db.ops || []).find((o) => o && o.id === id) : null; if (id && !estVenteRaisins(old)) return fail('Vente de raisins introuvable.');
  if (!isoValide(f.date)) return fail('Date de la vente invalide.', { champ: 'date' });
  if (!hasNum(f.kg) || !(num(f.kg) > 0)) return fail('Indiquez le poids vendu (kg).', { champ: 'kg' }); if (num(f.kg) > VENTE_RAISINS_KG_MAX) return fail('Poids invalide.', { champ: 'kg' });
  const p = f.parcelleId ? (db.parcelles || []).find((x) => x && x.id === f.parcelleId) : null; if (f.parcelleId && !p) return fail('Parcelle introuvable.', { champ: 'parcelleId' });
  const cruId = f.cruId || (p && p.cruId) || ''; if (!p && !cruId) return fail('Choisissez la parcelle, ou au moins le cru (village).', { champ: 'parcelleId' });
  const cpl = Array.isArray(f.complantation) && f.complantation.length ? complantationNorm(db, f.complantation) : []; const cepageId = (cpl.length && !cpl.includes(f.cepageId) ? cpl[0] : f.cepageId) || (p && p.cepageId) || '';
  if (!cepageId) return fail('Choisissez le cépage.', { champ: 'cepageId' });
  if (f.appellationId && !((db.lists || {}).appellations || []).some((a) => a && a.id === f.appellationId)) return fail('Appellation introuvable dans la liste.', { champ: 'appellationId' });
  if (!(db.apporteurs || []).some((a) => a && a.id === f.acheteurId)) return fail('Choisissez l’acheteur (partenaire).', { champ: 'acheteurId' });
  const spec = { type: 'apport', sousType: VENTE_RAISINS, date: f.date, kg: 0, cepageId, complantation: cpl.length ? [cepageId, ...cpl.filter((c) => c !== cepageId)] : [], qualifId: f.qualifId || 'conv', cruId, parcelleId: f.parcelleId || '', apporteurId: '', ref: String(f.ref || '').trim().slice(0, 80), notes: String(f.notes || '').trim(), operateurs: Array.isArray(f.operateurs) ? f.operateurs.filter(Boolean) : [],
    venteRaisins: { ...((old && old.venteRaisins) || {}), kg: r2(num(f.kg)), acheteurId: f.acheteurId, appellationId: f.appellationId || '' } };
  return opSave(db, spec, id || null, opts);
}
// alertes (jamais un refus) : rendement de la parcelle, raisins de la même parcelle déjà pesés le même jour (double saisie)
function venteRaisinsAlertes(db, R, f, id) {
  const out = []; if (!f.parcelleId || !isoOK(f.date)) return out;
  const pes = (db.ops || []).filter((o) => o && o.type === 'apport' && !estVenteRaisins(o) && !peseeRefusee(o) && o.date === f.date && o.parcelleId === f.parcelleId && num(o.kg) > 0);
  if (pes.length) out.push(`${pes.length} pesée(s) de cette parcelle le même jour (${fmt(sum(pes, (o) => o.kg))} kg) : ne saisissez ici que les raisins vendus, non pesés pour votre cave.`);
  const p = (db.parcelles || []).find((x) => x && x.id === f.parcelleId); const camp = campOf(db, f.date); const app = f.appellationId || (p && p.appellationId);
  if (p && camp && num(p.surface) > 0 && num(f.kg) > 0 && app) { const r = drRendement(db, app, venteCouleur(db, { cepageId: f.cepageId || p.cepageId }, app)) || {}; const recus = sum(Object.values((R || {}).raisins || {}).filter((x) => x.parcelleId === p.id && x.date >= camp.debut && x.date <= camp.fin), (x) => num(x.kg));
    const tot = recus + ventesKgParcelle(db, p.id, camp.debut, camp.fin) - (id ? venteRaisinsKg((db.ops || []).find((o) => o && o.id === id)) : 0) + num(f.kg); const ha = num(p.surface) / 100;
    if (hasNum(r.rk) && tot / ha > num(r.rk) + 0.5) out.push(`Rendement de ${fmt(Math.round(tot / ha))} kg/ha au-delà des ${fmt(num(r.rk))} kg/ha du cahier des charges (raisins vendus et gardés).`); }
  return out;
}
const VENTE_RAISINS_ENTETES = ['Date', 'N° de bon', 'Acheteur', 'Identifiant de l’acheteur', 'Parcelle', 'Cru (village)', 'Appellation', 'Cépage', 'Revendication', 'Poids vendu (kg)', 'Opérateur(s)', 'Notes'];
const venteRaisinsLigne = (db, o) => { const a = venteAcheteur(db, o); const app = venteAppellation(db, o); return [o.date, o.ref || '', a ? a.nom : '', a ? a.ident || '' : '', o.parcelleId ? parcelleName(db, o.parcelleId) : '', o.cruId ? cruName(db, o.cruId) : '', app ? lbl(db, 'appellations', app) : '', apportCepageTexte(db, o), qLabel(o.qualifId), venteRaisinsKg(o), operateursNoms(db, o.operateurs), o.notes || '']; };
// traçabilité : d'où viennent les raisins vendus et où ils sont partis
const venteTraceSous = (db, o) => [o.cruId ? cruName(db, o.cruId) : '', o.parcelleId ? parcelleName(db, o.parcelleId) : '', apportCepageTexte(db, o), `${fmt(venteRaisinsKg(o))} kg`, venteAcheteurNom(db, o) ? `vendus à ${venteAcheteurNom(db, o)}` : ''];
// déclaration de récolte : ligne G proposée d'après les ventes (une par acheteur), tant qu'elle n'a pas été complétée à la main
function venteDestinations(db, ventes, manuelles) {
  const par = {}; (ventes || []).forEach((r) => { const x = par[r.acheteurId] || (par[r.acheteurId] = { kg: 0, opIds: [] }); x.kg += r.kg; x.opIds.push(r.opId); });
  return Object.keys(par).filter((pid) => !(manuelles || []).some((x) => x && x.ligne === 'G' && x.partenaireId === pid && num(x.kg) > 0)).map((pid) => { const a = (db.apporteurs || []).find((x) => x && x.id === pid) || {}; return { id: `vr-${pid}`, ligne: 'G', partenaireId: pid, ident: a.ident || '', nom: a.nom || '', kg: Math.round(par[pid].kg), moutL: 0, volL: 0, auto: true, opIds: par[pid].opIds }; });
}
