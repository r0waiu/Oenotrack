/* Œnotrack 0.195.0-alpha.1 — fichiers pour VENDANGES (dépôt « DTI+ », JSON) : déclaration de récolte et de production d'un récoltant,
   déclaration de production d'un négociant vinificateur ou d'une cave coopérative ; produits associés de la récolte.
   Œnotrack prépare un FICHIER que l'on dépose soi-même dans le service en ligne VENDANGES : rien n'est envoyé, aucun hôte appelé.
   Documents EXPÉRIMENTAUX (« declarationRecolte », « declarationProduction » de DOCS_EXPERIMENTAUX) : à vérifier avant tout dépôt.
   Structure relevée le 24/12/2026 dans les documents techniques DTI+ publiés par la douane (récoltants, négociants, caves coopératives),
   lus hors dépôt et jamais copiés : une déclaration par fichier, champs dans l'ordre du document, toutes les valeurs écrites en texte,
   point décimal, volumes en hL (deux décimales), superficie en ha.arca (quatre décimales), raisins en kg entiers, mention valorisante
   toujours présente (« "" » sans mention), aucune balise facultative vide, date de dépôt réservée aux interprofessions.
   Produits associés : rebêches (REB), râpé (RAP), complément de rendement (CDR). Sites (n° à 13 caractères) : chaque produit y figure,
   à zéro s'il n'y est pas détenu (négociants, caves coopératives) ; rebêches et râpé n'y sont pas repris (exemples de la douane).
   Points à corriger : [{ champ, sujet (produit ou partenaire, donnée), msg, grave }] ; un point grave empêche le fichier.
   declarations[].motifModification = { code: ER | RV | AU, libelle } : aussi sur un brouillon rouvert après la date limite.
   declarationsRecolte[].valeurs[clé].{ rebeche, rape, cdr (L), rebCode, rapCode, cdrCode, cdrMention }. */
const VD_RECOLTE = 'recolte';
const VD_PRODUCTION = 'production';
const VD_CODE_RE = /^[1-4][BRS]\d{3}.{0,3}$/;
const VD_MOTIFS_ABSENCE = { climat: 'PC', sanitaire: 'PS', incendie: 'IN', gibier: 'DG', autre: 'AU' };
const VD_ZONES_TVA = ['A', 'C3A'];
const VD_MENTION = 'Fichier à déposer vous-même dans VENDANGES (dépôt d’un fichier « DTI+ »). Rien n’est envoyé par Œnotrack ; format relevé le 24/12/2026, à vérifier.';
const VD_CHAMPAGNE = 'AOC Champagne : à déclarer auprès du Comité Champagne, pas dans ce fichier.';

// ----- écriture des valeurs -----
const vdHL = (l) => String(Math.round(num(l)) / 100); // litres → hL
const vdHa = (ares) => String(Math.round(num(ares) * 100) / 10000); // ares → ha.arca
const vdKg = (kg) => String(Math.round(num(kg)));
const vdCampagne = (a) => `${num(a)}-${num(a) + 1}`;
const vdZone = (z) => DP_ZONES_JSON[z] || '';
const vdCode = (c) => String(c || '').trim().toUpperCase();
// n° EVV (CVI) à dix caractères (« FR » de tête retiré), ou n° de TVA étranger ; null : illisible
function vdIdent(s) {
  const t = String(s || '').replace(/\s/g, ''); const n = dpIdentNature(t); if (!t) return null;
  if (n === 'evv') { const e = t.replace(/^FR(?=\d{10}$)/i, ''); return /^[0-9A-Za-z]{10}$/.test(e) ? { evv: e.toUpperCase() } : null; }
  return n === 'tva' && dpEtranger(t) && t.length <= 14 ? { tva: t.toUpperCase() } : null;
}
const vdDecl = (db, quoi, id) => (quoi === VD_PRODUCTION ? dpDeclDe(db, id) : drDeclDe(db, id));
const vdLimite = (quoi, a) => (quoi === VD_PRODUCTION ? dpDateLimite(a) : `${num(a)}-12-10`);
// une déclaration déjà déposée puis rouverte, modifiée après la date limite, porte son motif
const vdMotifExige = (quoi, d, jour) => !!d && d.statut !== 'deposee' && Array.isArray(d.historique) && d.historique.length > 0 && String(jour || todayISO()) > vdLimite(quoi, d.campagne);
function vdMotifSet(db, quoi, id, s, uid) {
  const d = vdDecl(db, quoi, id); const m = drModifiable(d); if (m) return m; const code = String((s && s.code) || ''); const lib = String((s && s.libelle) || '').trim().slice(0, 1024);
  if (code && !DP_MOTIFS_MODIF.some((x) => x.id === code)) return fail('Motif de modification inconnu.', { champ: 'motifModif' });
  if (code) d.motifModification = { code, libelle: code === 'AU' ? lib : '' }; else delete d.motifModification;
  drTouche(d, uid); return okr();
}
const vdEvvDeclarant = (db, d) => { const dec = (d && d.instantane && d.instantane.declarant) || (d && d.declarant) || {}; const id = vdIdent(dec.evv) || vdIdent(drDeclarant(db).evv); return id && id.evv ? id.evv : ''; };

// ----- produits associés de la récolte (moteur 16yh) -----
// rebêches : appellation effervescente (en Champagne, elles sont dans l'eDR) ; râpé et complément de rendement : règles de la production
function drAssociesPour(db, appId, couleur) {
  const app = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); const ref = app && app.ref && app.ref.id ? appRefDef(app.ref.id) : null;
  const mousse = !!ref && (ref.cats || []).some((x) => x === 'effervescent' || x === 'petillant') && !edrAppChampagne(db, appId); return [...(mousse ? ['rebeche'] : []), ...dpAssociesPour(db, appId, couleur)];
}
// produits associés montrés dans la déclaration : proposés pour l'appellation, ou déjà renseignés
const drColonnesAssocies = (cols) => DP_ASSOCIES.filter((x) => (cols || []).some((c) => (c.associes || []).includes(x[1]) || num((c.v || {})[x[1]]) > 0));
const drAssociesDe = (c) => DP_ASSOCIES.filter((x) => num((c.v || {})[x[1]]) > 0);
function drAssociesAlertes(c) {
  const A = []; const S = c.associes || [];
  drAssociesDe(c).forEach((x) => { if (!String(c[x[2]] || '').trim()) A.push({ k: x[2], msg: { rebeche: 'Code du produit associé (rebêches) à indiquer.', rape: 'Code du produit associé (râpé) à indiquer.', cdr: 'Code du produit associé (complément de rendement) à indiquer.' }[x[1]] }); });
  if (num(c.v.rebeche) > 0 && !S.includes('rebeche')) A.push({ k: 'rebeche', msg: 'Les rebêches ne concernent que les vins mousseux et pétillants d’appellation.' });
  if (num(c.v.rape) > 0 && !S.includes('rape')) A.push({ k: 'rape', msg: 'Le râpé ne concerne que l’AOC Châteauneuf-du-Pape (rouge).' });
  if (num(c.v.cdr) > 0 && !S.includes('cdr')) A.push({ k: 'cdr', msg: 'Le complément de rendement ne concerne que certains vins doux et vins doux naturels.' });
  return A;
}

// ----- points communs -----
function vdPointsTete(db, quoi, d, maintenant) {
  const P = []; const jour = String(maintenant || '').slice(0, 10) || todayISO();
  if (!vdEvvDeclarant(db, d)) P.push({ champ: 'declarant', sujet: '', msg: 'Votre n° EVV (CVI, dix caractères) manque : Paramètres › Identité de la société.', grave: true });
  const m = d.motifModification || {};
  if (vdMotifExige(quoi, d, jour) && !m.code) P.push({ champ: 'motifModif', sujet: '', msg: 'Déclaration déjà déposée, modifiée après la date limite : choisissez le motif de la modification.', grave: true });
  if (m.code === 'AU' && !String(m.libelle || '').trim()) P.push({ champ: 'motifLibelle', sujet: '', msg: 'Précisez le motif de la modification.', grave: true });
  if (quoi === VD_RECOLTE && jour > `${num(d.campagne) + 1}-07-31`) P.push({ champ: 'campagne', sujet: '', msg: 'VENDANGES n’accepte plus de fichier après le 31 juillet qui suit la récolte.', grave: false });
  return P;
}
const vdPointCode = (P, champ, sujet, code) => { if (!vdCode(code)) P.push({ champ, sujet, msg: 'Code produit à indiquer.', grave: true }); else if (!VD_CODE_RE.test(vdCode(code))) P.push({ champ, sujet, msg: 'Code produit invalide : un chiffre de 1 à 4, la lettre B, R ou S, trois chiffres, puis trois caractères au plus.', grave: true }); };
const vdPointAssocie = (P, champ, sujet, code) => { if (!vdCode(code)) P.push({ champ, sujet, msg: 'Code du produit associé à indiquer.', grave: true }); else if (!VD_CODE_RE.test(vdCode(code))) P.push({ champ, sujet, msg: 'Code du produit associé invalide.', grave: true }); };
const vdMotifObjet = (d, exige) => { const m = (d && d.motifModification) || {}; return m.code && (exige || d.statut === 'deposee') ? { motifModification: { code: m.code, ...(m.code === 'AU' ? { libelleAutre: String(m.libelle || '').slice(0, 1024) } : {}) } } : {}; };
// sites concernés : ceux qui détiennent un volume, et ceux qui portent un n° de la douane
const vdSites = (db, S) => (db.sites || []).filter((s) => s && (String(s.codeDouane || '').trim() || S.some((x) => num((x.sites || {})[s.id]) > 0)));
// répartition d'un total entre les sites : au litre près, l'écart d'arrondi sur le plus gros
function vdRepartir(sites, total, S) {
  const tot = Math.round(num(total)); const base = S.map((s) => Math.max(0, num((sites || {})[s.id]))); const tb = sum(base, (x) => x); if (!(tb > 0)) return S.map((_, i) => (i === 0 ? tot : 0));
  const L = base.map((x) => Math.round((x / tb) * tot)); const g = L.indexOf(Math.max(...L)); L[g] += tot - sum(L, (x) => x); return L;
}
// lignes = [{ code, mention, total, sites, sujet, champ, exact }] ; un même code et une même mention réunis
// zeros : un produit absent d'un site y figure à zéro (négociants, caves coopératives) ; récoltant : seulement les sites et les produits détenus
function vdSitesObjet(db, lignes, zeros) {
  const S = vdSites(db, lignes); if (S.length < 2) return null; const par = [];
  lignes.filter((x) => num(x.total) > 0).forEach((x) => { const V = vdRepartir(x.sites, x.total, S); let y = par.find((z) => z.code === x.code && z.mention === x.mention); if (!y) { y = { code: x.code, mention: x.mention, V: S.map(() => 0) }; par.push(y); } y.V = y.V.map((v, i) => v + V[i]); });
  if (!par.length) return null; const L = S.map((s, i) => ({ codeSite: String(s.codeDouane || '').replace(/\s/g, '').toUpperCase(), produits: par.filter((y) => zeros || y.V[i] > 0).map((y) => ({ codeProduit: y.code, mentionValorisante: y.mention, volumeObtenu: vdHL(y.V[i]) })) }));
  return { sites: L.filter((x) => x.produits.length) };
}
function vdPointsSites(db, P, lignes, zeros) {
  const L = lignes.filter((x) => num(x.total) > 0); const S0 = vdSites(db, L); if (S0.length < 2 || !L.length) return; const S = zeros ? S0 : S0.filter((s) => L.some((x) => num((x.sites || {})[s.id]) > 0));
  S.forEach((s) => { if (!/^[0-9A-Za-z]{13}$/.test(String(s.codeDouane || '').replace(/\s/g, ''))) P.push({ champ: `siteCode:${s.id}`, sujet: s.nom, msg: 'N° de site de la douane (13 caractères) à indiquer dans la fiche du site (Paramètres › Lieux).', grave: true }); });
  L.forEach((x) => { const t = sum(Object.keys(x.sites || {}), (k) => num(x.sites[k])); if (Math.abs(t - num(x.total)) > DP_TOLERANCE_L) P.push({ champ: x.champ, sujet: x.sujet, msg: 'La somme des sites n’égale pas le volume du produit : corrigez la répartition.', grave: true }); });
}

// ----- récolte -----
// colonnes du fichier (l'AOC Champagne se déclare au Comité Champagne) et points à corriger
function vdRecolte(db, R, d, maintenant) {
  const P = vdPointsTete(db, VD_RECOLTE, d, maintenant); const toutes = drColonnes(db, R, d); const cols = toutes.filter((c) => !edrAppChampagne(db, c.appellationId)); const pt = (champ, sujet, msg, grave) => P.push({ champ, sujet, msg, grave: grave !== false });
  toutes.filter((c) => !cols.includes(c)).forEach((c) => pt(`v:${c.cle}:E`, c.libelle, VD_CHAMPAGNE, false));
  cols.forEach((c) => {
    const n = c.libelle; const v = c.v; const k = (x) => `v:${c.cle}:${x}`; const z = vdZone(c.zone); const D = c.destinations || []; const app = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === c.appellationId);
    vdPointCode(P, k('code'), n, c.code); if (!z) pt(k('zone'), n, 'Zone de récolte à choisir.'); else if (VD_ZONES_TVA.includes(z)) pt(k('zone'), n, 'Les zones A et C III a sont réservées aux achats hors de France.');
    if (app && app.ref && app.ref.region === 'alsace') pt(k('code'), n, 'En Alsace, la déclaration se fait auprès de l’interprofession : à vérifier avant de déposer ce fichier.', false);
    if (!(num(c.ares) > 0)) pt(k('ares'), n, 'Superficie de la récolte à indiquer.', !c.motif);
    if (c.motif) { if (v.E > 0 || v.K > 0 || D.length) pt(k('motif'), n, 'Un motif d’absence de récolte exclut toute récolte et toute destination.'); if (c.motif === 'autre' && !String(c.motifTexte || '').trim()) pt(k('motif'), n, 'Précisez le motif d’absence de récolte.'); return; }
    if (!(v.E > 0)) pt(k('E'), n, 'Indiquez la récolte totale (E) ou un motif d’absence (F).');
    else if (!D.length && !(v.K > 0)) pt(k('K'), n, 'Aucune destination ni récolte conservée (lignes G à K).');
    if (Math.abs(v.E - (v.K + sum(D, (x) => num(x.volL)))) > DR_TOLERANCE_L) pt(k('E'), n, 'La récolte totale (E) n’égale pas la somme des lignes G à K.', false);
    if (Math.abs(v.K - v.L - v.M) > DR_TOLERANCE_L) pt(k('K'), n, 'Les lignes L et M n’égalent pas la ligne K.', false);
    D.forEach((x) => { const id = vdIdent(x.ident); const s = `${n} — ${x.nom}`; const ch = `dest:${x.id}`;
      if (!id) pt(ch, s, 'N° EVV (CVI, dix caractères) du destinataire à indiquer.'); else if (id.tva && (x.ligne === 'I' || x.ligne === 'J')) pt(ch, s, 'Une cave coopérative ou un bailleur se déclare par son n° EVV (CVI).');
      if (!(num(x.volL) > 0)) pt(ch, s, 'Volume de vin obtenu à indiquer.'); if ((x.ligne === 'I' || x.ligne === 'J') && num(x.kg) > 0 && num(x.moutL) > 0) pt(ch, s, 'Raisins et moûts : faites deux destinations, une pour chacun.'); });
    if (uniq(D.filter((x) => x.ligne === 'J').map((x) => (vdIdent(x.ident) || {}).evv || x.nom)).length > 1) pt(k('E'), n, 'Le format n’accepte qu’un seul bailleur vinificateur par produit (ligne J).');
    if ((v.L > 0 || v.M > 0) && !(v.K > 0)) pt(k('K'), n, 'Un volume en vinification ou non vinifié suppose une récolte conservée (ligne K).');
    if ((v.N > 0 || v.O > 0) && !(v.M > 0)) pt(k('M'), n, 'Les lignes N et O supposent un volume non vinifié (ligne M).');
    if ((v.P > 0 || num(v.P1) > 0 || v.Q > 0 || v.R > 0) && !(v.L > 0)) pt(k('L'), n, 'Les lignes P à R supposent un volume en vinification (ligne L).');
    if (num(v.P2) > 0 && !(num(v.P1) > 0)) pt(k('P1'), n, 'Alcool ajouté (ligne P2) sans volume de moût apte à l’AOP (ligne P1).');
    if ((v.S > 0 || v.T > 0) && !(v.Q > 0)) pt(k('Q'), n, 'Un VSI ou un VCI suppose un volume en dépassement (ligne Q).');
    if (num(v.P1) > 0) pt(k('P1'), n, 'Vin doux naturel ou vin de liqueur : le fichier porte les lignes P1 et P2, la ligne P n’y est pas écrite.', false);
    drAssociesDe(c).forEach((x) => { vdPointAssocie(P, k(x[2]), n, c[x[2]]); if (x[1] !== 'rebeche') pt(k(x[1]), n, 'Produit associé écrit comme conservé et mis en vinification dans votre cave : à vérifier.', false); });
    if (c.kgNonPresse > 0.5 || c.estime) pt(k('E'), n, 'Volumes encore provisoires (raisins à presser ou vendange en cuve).', false);
  });
  const codes = cols.map((c) => `${vdCode(c.code)}|${c.mention}|${c.zone}`); cols.forEach((c, i) => { if (vdCode(c.code) && codes.indexOf(codes[i]) !== i) pt(`v:${c.cle}:code`, c.libelle, 'Ce code produit figure déjà dans la déclaration (même mention, même zone).', false); });
  const A = drAchats(db, R, d).filter((x) => x.inclus);
  A.forEach((x) => { const s = `${x.nom} — ${x.libelle}`; const k = (y) => `achat:${x.k}:${y}`; if (!vdIdent(x.ident)) pt(k('ident'), s, 'N° EVV (CVI) ou TVA du vendeur à indiquer (fiche du partenaire).'); vdPointCode(P, k('code'), s, x.code); if (!(x.kg > 0) && !(x.moutL > 0)) pt(k('kg'), s, 'Achat sans raisins ni moûts.'); });
  const sites = vdRecolteSites(cols); vdPointsSites(db, P, sites);
  if (!cols.length) pt('produits', '', toutes.length ? 'Toute la récolte est en AOC Champagne : aucun fichier à préparer pour VENDANGES.' : 'Aucun produit à déclarer pour cette campagne.');
  return { cols, achats: A, sites, points: P };
}
function vdRecolteSites(cols) {
  const out = []; cols.filter((c) => !c.motif).forEach((c) => {
    if (c.v.P > 0) out.push({ code: vdCode(c.code), mention: c.mention, total: c.v.P, sites: c.sites, sujet: c.libelle, champ: `v:${c.cle}:P` });
    if (num(c.v.cdr) > 0) { const t = sum(Object.keys(c.sites || {}), (k) => num(c.sites[k])); const s = {}; Object.keys(c.sites || {}).forEach((k) => { s[k] = t > 0 ? (num(c.sites[k]) / t) * num(c.v.cdr) : 0; }); out.push({ code: vdCode(c.cdrCode), mention: String(c.cdrMention || ''), total: c.v.cdr, sites: s, sujet: c.libelle, champ: `v:${c.cle}:cdr` }); } });
  return out;
}
const vdTvaDest = (x, suf) => ({ [`numero${suf}`]: vdIdent(x.ident).tva, ...(x.nom ? { [`nom${suf}`]: String(x.nom).slice(0, 128) } : {}), ...(dpPaysDe(x.ident) ? { [`pays${suf}`]: dpPaysDe(x.ident) } : {}) });
function vdRecolteObjet(db, R, d, X, maintenant) {
  const exige = vdMotifExige(VD_RECOLTE, d, String(maintenant || '').slice(0, 10)); const pos = (o, k, l) => { if (num(l) > 0) o[k] = vdHL(l); }; const qui = (x) => { const id = vdIdent(x.ident); return id.evv ? { numeroEvvDestinataire: id.evv } : { destinataireTVA: vdTvaDest(x, 'DestinataireTVA') }; };
  const produits = X.cols.map((c) => {
    const v = c.v; const D = c.destinations || []; const de = (g) => D.filter((x) => x.ligne === g); const o = { typeRecoltant: 'EX', codeProduit: vdCode(c.code), mentionValorisante: String(c.mention || '').slice(0, 256), zoneRecolte: vdZone(c.zone), superficieRecolte: vdHa(c.ares), recolteTotale: vdHL(v.E) };
    if (c.motif) { o.motifAbsenceRecolte = { codeAbsenceRecolte: VD_MOTIFS_ABSENCE[c.motif], ...(c.motif === 'autre' ? { motifAutreAbsenceRecolte: String(c.motifTexte || '').slice(0, 256) } : {}) }; return o; }
    if (de('G').length) o.destinationVentesRaisins = de('G').map((x) => ({ ...qui(x), ...(num(x.kg) > 0 ? { quantiteVenteRaisins: vdKg(x.kg) } : {}), volObtenuIssuRaisins: vdHL(x.volL) }));
    if (de('H').length) o.destinationVentesMouts = de('H').map((x) => ({ ...qui(x), ...(num(x.moutL) > 0 ? { quantiteVenteMouts: vdHL(x.moutL) } : {}), volObtenuIssuMouts: vdHL(x.volL) }));
    if (de('I').length) o.destinationApportsCaveCoop = de('I').map((x) => ({ numeroEvvCaveCoop: vdIdent(x.ident).evv, ...(num(x.moutL) > 0 ? { quantiteApportMouts: vdHL(x.moutL), volObtenuApportMouts: vdHL(x.volL) } : { ...(num(x.kg) > 0 ? { quantiteApportRaisins: vdKg(x.kg) } : {}), volObtenuApportRaisins: vdHL(x.volL) }) }));
    if (de('J').length) { const J = de('J'); const m = J.filter((x) => num(x.moutL) > 0); const r = J.filter((x) => !(num(x.moutL) > 0)); const kg = sum(r, (x) => num(x.kg));
      o.destinationVinifieeParBailleur = { numeroEvvBailleur: vdIdent(J[0].ident).evv, ...(kg > 0 ? { quantiteRaisins: vdKg(kg) } : {}), ...(m.length ? { quantiteMouts: vdHL(sum(m, (x) => num(x.moutL))) } : {}), ...(r.length ? { volObtenuPartRaisins: vdHL(sum(r, (x) => num(x.volL))) } : {}), ...(m.length ? { volObtenuPartMouts: vdHL(sum(m, (x) => num(x.volL))) } : {}) }; }
    pos(o, 'conserveCaveParticuliereExploitant', v.K); pos(o, 'volEnVinification', v.L); pos(o, 'volNonVinifie', v.M); pos(o, 'VolMcMcrObtenu', v.N); pos(o, 'volMoutJusDeRaisinsObtenu', v.O);
    if (num(v.P1) > 0) { pos(o, 'volMoutApteAOP', v.P1); pos(o, 'volAlcoolAjoute', v.P2); } else pos(o, 'volVinRevendicableOuCommercialisable', v.P);
    pos(o, 'volDRAOuLiesSoutirees', v.Q); pos(o, 'volEauEliminee', v.R); pos(o, 'VSI', v.S); pos(o, 'VCI', v.T);
    const A = drAssociesDe(c); if (A.length) o.produitsAssocies = A.map((x) => { const l = vdHL(v[x[1]]); return { typeAssociation: x[0], codeProduitAssocie: vdCode(c[x[2]]), ...(x[0] === 'CDR' ? { mentionValorisanteProdAssocie: String(c.cdrMention || '') } : {}), recolteTotaleProdAssocie: l, conserveCavePartExploitProdAssocie: l, volEnVinificationProdAssocie: l, ...(x[0] === 'CDR' ? { volVinRevendicOuCommerciaProdAssocie: l } : {}) }; });
    return o;
  });
  const achats = X.achats.flatMap((x) => { const id = vdIdent(x.ident); const t = { typeAchat: x.motif, ...(id.evv ? { numeroEvvVendeur: id.evv } : { vendeurTVA: vdTvaDest(x, 'VendeurTVA') }) }; const code = vdCode(x.code);
    return [...(x.kg > 0 ? [{ ...t, poidsRaisinsAchete: vdKg(x.kg), codeProduit: code }] : []), ...(x.moutL > 0 ? [{ ...t, volumeMoutsAchete: vdHL(x.moutL), codeProduit: code }] : [])]; });
  const S = vdSitesObjet(db, X.sites);
  return { declarationsRecolteProductionRecoltants: [{ campagne: vdCampagne(d.campagne), numeroCVIRecoltant: vdEvvDeclarant(db, d), ...vdMotifObjet(d, exige), declarationProduitsRecoltes: { produitsRecoltes: produits }, ...(S ? { declarationVolumesObtenusParSite: S } : {}), ...(achats.length ? { declarationAchatsDeVendange: { achats } } : {}) }] };
}

// ----- production (négociant vinificateur, cave coopérative) -----
function vdProduction(db, R, d, maintenant) {
  const P = vdPointsTete(db, VD_PRODUCTION, d, maintenant); const pt = (champ, sujet, msg, grave) => P.push({ champ, sujet, msg, grave: grave !== false }); const coop = d.type === 'cooperative';
  const toutes = dpLignes(db, R, d); const L = toutes.filter((l) => !edrAppChampagne(db, l.appellationId)); const nCh = toutes.length - L.length;
  if (nCh) pt('champagne', '', VD_CHAMPAGNE, false);
  if (nCh && !coop && dpLies(db, R, d).volL > 0) pt('lies', '', 'Les lies proposées comptent aussi vos achats en AOC Champagne : à vérifier.', false);
  L.forEach((l) => {
    const s = `${l.nom} — ${l.libelle}`; const v = l.v; const k = (x) => `v:${l.k}:${x}`; const id = vdIdent(l.ident); const z = vdZone(l.zone);
    if (!id) pt(k('ident'), s, coop ? 'N° EVV (CVI, dix caractères) de l’apporteur à indiquer.' : 'N° EVV (CVI, dix caractères) du fournisseur, ou son n° de TVA hors de France, à indiquer.'); else if (coop && !id.evv) pt(k('ident'), s, 'Un apporteur de cave coopérative se déclare par son n° EVV (CVI).');
    vdPointCode(P, k('code'), s, l.code); if (!z) pt(k('zone'), s, 'Zone de récolte à choisir.'); else if (VD_ZONES_TVA.includes(z) && !(id && id.tva)) pt(k('zone'), s, 'Les zones A et C III a sont réservées aux achats hors de France.');
    if (!(num(l.ares) > 0)) pt(k('ares'), s, 'Superficie de la récolte à indiquer.');
    if (id && id.tva && (!String(l.adresse || '').trim() || !String(l.pays || '').trim())) pt(k('adresse'), s, 'Fournisseur hors de France : indiquez son adresse et son pays.');
    const r = coop ? v.apportRaisins : v.kg; if ((r > 0) !== (v.volRaisins > 0)) pt(k('volRaisins'), s, 'Raisins et volume issu des raisins vont ensemble : complétez l’un ou l’autre.'); if ((v.moutL > 0) !== (v.volMouts > 0)) pt(k('volMouts'), s, 'Moûts et volume issu des moûts vont ensemble : complétez l’un ou l’autre.');
    if (!(r > 0) && !(v.moutL > 0)) pt(k('volRaisins'), s, 'Ni raisins ni moûts : ligne vide.'); if (r > 0 && v.moutL > 0) pt(k('ares'), s, 'Raisins et moûts : deux déclarations de ce partenaire, superficie répartie au prorata des volumes.', false);
    if (coop && (v.vci > 0 || v.vsi > 0 || v.eau > 0) && !(v.eliminer > 0)) pt(k('eliminer'), s, 'Le VCI, le VSI et l’eau éliminée supposent un volume à éliminer.');
    DP_ASSOCIES.filter((x) => num(v[x[1]]) > 0).forEach((x) => vdPointAssocie(P, k(x[2]), s, l[x[2]]));
    if (l.kgNonPresse > 0.5 || l.estime) pt(k('volRaisins'), s, 'Volumes encore provisoires (raisins à presser ou vendange en cuve).', false);
  });
  const sites = vdProductionSites(db, L, toutes, d); vdPointsSites(db, P, sites, true);
  if (!L.length) pt('lignes', '', toutes.length ? 'Toutes les lignes sont en AOC Champagne : aucun fichier à préparer pour VENDANGES.' : 'Aucun achat ni apport à déclarer pour cette campagne.');
  return { lignes: L, sites, points: P };
}
// volumes par site : produit principal (réparti entre ses mentions au prorata) et compléments de rendement
function vdProductionSites(db, L, toutes, d) {
  const out = []; dpSites(db, toutes, d).forEach((x) => {
    const lx = L.filter((l) => l.cle === x.cle); if (!lx.length) return; const tot = sum(lx, (l) => l.v.volRaisins + l.v.volMouts); const ts = sum(Object.keys(x.sites), (k) => num(x.sites[k])); const part = (vol) => { const s = {}; Object.keys(x.sites).forEach((k) => { s[k] = tot > 0 ? num(x.sites[k]) * (vol / tot) : 0; }); return s; };
    const par = {}; lx.forEach((l) => { const q = `${vdCode(l.code)}|${l.mention}`; (par[q] = par[q] || { code: vdCode(l.code), mention: String(l.mention || ''), total: 0 }).total += l.v.volRaisins + l.v.volMouts; });
    Object.values(par).forEach((p) => out.push({ ...p, sites: part(p.total), sujet: x.libelle, champ: `site:${x.cle}` }));
    lx.filter((l) => num(l.v.cdr) > 0).forEach((l) => { const s = {}; Object.keys(x.sites).forEach((k) => { s[k] = ts > 0 ? (num(x.sites[k]) / ts) * num(l.v.cdr) : 0; }); out.push({ code: vdCode(l.cdrCode), mention: String(l.cdrMention || ''), total: num(l.v.cdr), sites: s, sujet: x.libelle, champ: `site:${x.cle}` }); });
  }); return out;
}
function vdProductionObjet(db, R, d, X, maintenant) {
  const coop = d.type === 'cooperative'; const exige = vdMotifExige(VD_PRODUCTION, d, String(maintenant || '').slice(0, 10)); const par = [];
  const associes = (l, mouts) => { const A = DP_ASSOCIES.filter((x) => num(l.v[x[1]]) > 0); return A.length ? { produitsAssocies: A.map((x) => ({ typeAssociation: x[0], codeProduitAssocie: vdCode(l[x[2]]), ...(x[0] === 'CDR' ? { mentionValorisanteProduitAssocie: String(l.cdrMention || '') } : {}), [mouts ? 'volumeIssuMoutsProduitAssocie' : 'volumeIssuRaisinsProduitAssocie']: vdHL(l.v[x[1]]) })) } : {}; };
  X.lignes.forEach((l) => {
    const v = l.v; const id = vdIdent(l.ident); const r = coop ? v.apportRaisins : v.kg; const deux = r > 0 && v.moutL > 0; const tv = v.volRaisins + v.volMouts; const aR = deux && tv > 0 ? Math.round(l.ares * (v.volRaisins / tv) * 100) / 100 : l.ares;
    const tete = coop ? { numeroCVIApporteur: id.evv } : id.evv ? { numeroEvvFournisseur: id.evv } : { numeroTVAFournisseurEtranger: id.tva, nomFournisseurEtranger: String(l.nom || ''), adresseFournisseurEtranger: String(l.adresse || ''), paysFournisseurEtranger: String(l.pays || '') };
    // volumes propres à la cave coopérative : portés une seule fois (par les raisins quand il y en a)
    const plus = () => { if (!coop) return {}; const o = {}; [['alcool', 'volumeAlcoolAjoute'], ['mc', 'volumeMoutConcentre'], ['jus', 'volumeJusDeRaisins']].forEach(([a, b]) => { if (v[a] > 0) o[b] = vdHL(v[a]); });
      if (v.eliminer > 0) o.volumesAEliminer = { volumeAEliminer: vdHL(v.eliminer), ...(v.vci > 0 ? { volumeComplementaireIndividuel: vdHL(v.vci) } : {}), ...(v.vsi > 0 ? { volumeSubstituableIndividuel: vdHL(v.vsi) } : {}), ...(v.eau > 0 ? { volumeEauElimine: vdHL(v.eau) } : {}) }; return o; };
    const code = vdCode(l.code); const mention = String(l.mention || ''); let p = par.find((x) => x.codeProduit === code && x.mentionValorisante === mention); if (!p) { p = { codeProduit: code, mentionValorisante: mention, [coop ? 'apports' : 'fournisseurs']: [] }; par.push(p); } const F = p[coop ? 'apports' : 'fournisseurs']; const zone = { zoneRecolte: vdZone(l.zone) };
    if (r > 0) F.push({ ...tete, ...zone, superficieRecolte: vdHa(aR), ...(coop ? { volumeApportRaisins: vdHL(r) } : { quantiteAchatRaisins: vdKg(r) }), volumeIssuRaisins: vdHL(v.volRaisins), ...plus(), ...associes(l, false) });
    if (v.moutL > 0) F.push({ ...tete, ...zone, superficieRecolte: vdHa(l.ares - (deux ? aR : 0)), [coop ? 'volumeApportMouts' : 'volumeAchatMouts']: vdHL(v.moutL), volumeIssuMouts: vdHL(v.volMouts), ...(deux ? {} : plus()), ...(deux ? {} : associes(l, true)) });
  });
  const S = vdSitesObjet(db, X.sites, true); const base = { campagne: vdCampagne(d.campagne) }; const sites = S ? { declarationVolumesObtenusParSite: S } : {};
  return coop ? { declarationsProductionCaves: [{ ...base, numeroCVICave: vdEvvDeclarant(db, d), ...vdMotifObjet(d, exige), declarationApports: { produits: par }, ...sites }] }
    : { declarationsProductionsNegociants: [{ ...base, numeroCVINegociant: vdEvvDeclarant(db, d), ...vdMotifObjet(d, exige), volumeLies: vdHL(dpLies(db, R, d).volL), declarationAchats: { produits: par }, ...sites }] };
}

// ----- le fichier -----
const vdPoints = (db, R, quoi, d, maintenant) => (d ? (quoi === VD_PRODUCTION ? vdProduction : vdRecolte)(db, R, d, maintenant).points : []);
const vdFichierNom = (db, quoi, d) => docExpNomFichier(quoi === VD_PRODUCTION ? 'declarationProduction' : 'declarationRecolte', `vendanges-${quoi === VD_PRODUCTION ? (d.type === 'cooperative' ? 'cave-cooperative' : 'negociant') : 'recolte'}-${d.campagne}.json`);
// fichier à déposer soi-même dans VENDANGES ; refusé tant qu'un point bloquant reste
function vdFichier(db, R, quoi, id, maintenant) {
  const d = vdDecl(db, quoi, id); if (!d) return fail('Déclaration introuvable.'); const X = (quoi === VD_PRODUCTION ? vdProduction : vdRecolte)(db, R, d, maintenant); const G = X.points.filter((p) => p.grave);
  if (G.length) return fail(G.length === 1 ? G[0].msg : `${G.length} points à corriger avant de préparer le fichier. Le premier : ${G[0].msg}`, { champ: G[0].champ, points: X.points });
  const objet = (quoi === VD_PRODUCTION ? vdProductionObjet : vdRecolteObjet)(db, R, d, X, maintenant); return okr({ nom: vdFichierNom(db, quoi, d), objet, texte: JSON.stringify(objet, null, 2), points: X.points });
}
