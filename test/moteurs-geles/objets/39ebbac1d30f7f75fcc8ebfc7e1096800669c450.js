/* Œnotrack 0.186.0-alpha.1 — titres de mouvement, suite (moteur 16ye) :
   - MVV de raisins (M001) préparé depuis une ou plusieurs pesées d'un même vendeur, en enlèvement à la propriété : un produit par
     appellation, cépage et millésime (le fichier de la douane n'accepte qu'UN code de cépage par produit : `Cepage` est un nombre) ;
     pesées sans vendeur (votre récolte) : aucun titre proposé ;
   - documents cités dans un DAE (`DocumentCertificate`, 9 au plus, description et référence) : titresMouvement[].documents
     [{ description, reference }] ; le type de document (table Ref_15 de la douane, non relevée) n'est pas écrit ;
   - pièces jointes d'un titre : db.docs de cible { type: 'titre', id } (jamais dans le fichier) ;
   - n° du titre dans les fiches d'enregistrement : tmFicheTexte. Prix d'un produit : DSA seulement (champ `Prix`, facultatif ;
     sans objet pour un MVV, absent du format DTI+ d'un DAE). */
const TM_DOCS_MAX = 9;
function tmDocumentsNorm(L) {
  const out = []; for (const x of (Array.isArray(L) ? L : [])) { if (!x || typeof x !== 'object') continue; const d = { description: tmTxt(x.description, 350), reference: tmTxt(x.reference, 350) }; if (d.description || d.reference) out.push(d); }
  if (out.length > TM_DOCS_MAX) return { msg: `Un DAE cite au plus ${TM_DOCS_MAX} documents.`, champ: 'documents' }; return { documents: out };
}
const tmDocumentsFichier = (t) => (t && t.type === 'dae' && Array.isArray(t.documents) ? t.documents : []).filter((d) => d && (d.description || d.reference)).slice(0, TM_DOCS_MAX).map((d) => ({ DocumentDescription: tmLangue(d.description), ReferenceOfDocument: tmLangue(d.reference) }));
// pièces jointes
const tmDocs = (db, id) => (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'titre' && d.cible.id === id);
function tmDocsRetirer(db, id) { if (tmDocs(db, id).length) db.docs = (db.docs || []).filter((d) => !(d && d.cible && d.cible.type === 'titre' && d.cible.id === id)); }
// ----- raisins -----
const tmPeseeTitrable = (op) => !!op && op.type === 'apport' && op.sousType !== 'encuvage' && !!op.apporteurId && num(op.kg) > 0 && !(typeof peseeRefusee === 'function' && peseeRefusee(op));
const tmPeseesSansTitre = (db, depuis) => (db.ops || []).filter((o) => tmPeseeTitrable(o) && (!depuis || o.date >= depuis) && !tmDeOp(db, o.id) && !drEstPropre(db, o.apporteurId)).sort((a, b) => (a.date === b.date ? num((b.pesee || {}).num) - num((a.pesee || {}).num) : a.date < b.date ? 1 : -1));
function tmPeseeInfos(db, R, o) {
  const p = o.pesee || {}; const par = (db.parcelles || []).find((x) => x && x.id === o.parcelleId); const appId = p.appellationId || (par && par.appellationId) || drAppDuCru(db, o.cruId || (par && par.cruId));
  const app = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId) || null; const signe = String((app && app.ref && app.ref.signe) || '').toUpperCase(); const cep = ((db.lists && db.lists.cepages) || []).find((x) => x && x.id === o.cepageId) || null;
  const v = typeof drVolumesPesees === 'function' ? drVolumesPesees(db, R)[o.id] : null; const cs = v ? Object.keys(v.couleurs).sort((a, b) => v.couleurs[b] - v.couleurs[a]) : [];
  const champ = !!app && tmCle(app.label) === 'champagne'; const couleur = cs[0] || (champ || (cep && typeof cepageEstBlanc === 'function' && cepageEstBlanc(db, o.cepageId)) ? 'blanc' : 'rouge');
  return { appId, app: app ? app.label : '', ao: app ? (/IGP/.test(signe) ? '2' : '1') : '3', couleur, cepage: cep ? cep.label : '', cepages: apportCepages(o).map((c) => (((db.lists && db.lists.cepages) || []).find((x) => x && x.id === c) || {}).label || '').filter(Boolean), cru: typeof cruName === 'function' && o.cruId ? cruName(db, o.cruId) : '', annee: String(caCampagneDe(o.date)) };
}
// un produit par appellation, cépage (principal d'une complantation) et année ; caisses des pesées = récipients
function tmArticlesRaisins(db, R, ops) {
  const S = tmReglage(db); const G = {}; const ordre = [];
  ops.forEach((o) => { const I = tmPeseeInfos(db, R, o); const k = `${I.appId}|${o.cepageId || ''}|${I.couleur}|${o.qualifId || ''}`; if (!G[k]) { G[k] = { I, L: [], cep: o.cepageId, q: o.qualifId }; ordre.push(k); } G[k].L.push(o); });
  return ordre.map((k) => { const { I, L, cep, q } = G[k]; const p = (o) => o.pesee || {}; const caisses = L.every((o) => num(p(o).caisses) > 0) ? sum(L, (o) => num(p(o).caisses)) : 0; const brut = L.every((o) => num(p(o).brutKg) > 0) ? sum(L, (o) => num(p(o).brutKg)) : null;
    const cpl = uniq(L.flatMap((o) => tmPeseeInfos(db, R, o).cepages)); const crus = uniq(L.map((o) => tmPeseeInfos(db, R, o).cru).filter(Boolean));
    return { opId: L[0].id, code: L.map((o) => (p(o).num ? `P${p(o).num}` : '')).filter(Boolean).join(', ').slice(0, 60), designation: ['Raisins', I.app, I.annee, q && q !== 'conv' ? qLabel(q) : '', crus.length ? `crus : ${crus.slice(0, 6).join(', ')}` : '', cpl.length ? `cépages : ${cpl.join(', ')}` : ''].filter(Boolean).join(' · ').slice(0, 200),
      produit: 'M001', nc: tmProduitMvv('M001').nc[0], recipients: caisses > 0, ao: I.ao, appellation: I.app ? tmAppellationPropose(I.app, I.couleur, {}) : tmAppellationPropose('vin sans indication geographique', I.couleur, {}), cepage: tmCepageCode(db, cep), zone: S.zoneMvv, manips: [],
      poidsNet: Math.round(sum(L, (o) => num(o.kg)) * 10) / 10, ...(caisses > 0 ? { nbRecipients: caisses } : {}), ...(brut ? { poidsBrut: Math.round(brut * 10) / 10 } : {}) }; });
}
// n° du titre pour une fiche d'enregistrement ou une opération : « MVV n° … » une fois déposé, sinon le n° de référence
function tmFicheTexte(db, op) {
  const t = tmTitreDeOp(db, op); if (!t) return ''; const ty = (tmType(tmTypeDe(t)) || {}).label || ''; return t.statut === 'depose' && t.reference ? `${ty} n° ${t.reference}` : `${ty} ${t.numero}`;
}
