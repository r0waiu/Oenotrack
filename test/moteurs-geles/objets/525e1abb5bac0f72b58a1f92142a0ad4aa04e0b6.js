/* ============ LISTES À IMPRIMER DES PRODUITS D'HYGIÈNE ET DE MAINTENANCE (0.167.0-alpha.1) ============
   Demande de l'exploitation du 23/12/2026 : « imprimer un affichage de liste des produits d'hygiène mais aussi produits de maintenance :
   proposer plusieurs formes de liste avec personnalisation des données à intégrer », puis « la possibilité de télécharger la liste ».
   Choix validés : tableau, affiche murale, vignettes, liste par rubrique ; choix des produits, regroupement et tri, titre / consignes / pied,
   QR vers la fiche ; modèles nommés communs à l'équipe ; même mise en page que les plans (A4, A3, affiche, feuilles ou taille, couleurs).
   Données : db.listesProduits = [{ id, domaine: hygiene | maintenance, nom, forme, champs [ids ordonnés], groupe, tri, filtres { lieu, nature,
   famille, fournisseur, rev, stock, inactifs }, ids (null = selon les filtres), exclus [ids], colonnes, titre, consignes, urgence, reference,
   version, logo, miseEnPage { format, … }, couleur { param, rev, etendue, legende }, par, le, maj, majPar }]. La liste imprimée n'est jamais gardée. */
const LP_DOMAINES = {
  hygiene: { id: 'hygiene', label: 'Produits d’hygiène', modules: ['hygiene'], type: 'produitHygiene' },
  maintenance: { id: 'maintenance', label: 'Produits de maintenance et consommables', modules: ['equipements', 'hygiene'], type: 'produitMaintenance' },
  // 0.182.0-alpha.1 : intrants ; « nature » = famille du catalogue, « famille » = catégorie
  intrants: { id: 'intrants', label: 'Intrants', modules: ['intrants'], type: 'produit' },
};
const lpDomaine = (d) => (d === 'maintenance' || d === 'intrants' ? d : 'hygiene');
const LP_FORMES = [{ id: 'tableau', label: '▦ Tableau' }, { id: 'affiche', label: '🖼 Affiche murale' }, { id: 'vignettes', label: '🏷 Vignettes' }, { id: 'rubriques', label: '☰ Liste par rubrique' }];
// champ : [identifiant, libellé, nature : '' texte de l'application | 'd' donnée saisie (jamais traduite) | pictos | epi | mention | qr]
const LP_CHAMPS = {
  hygiene: [['nom', 'Produit', 'd'], ['nature', 'Nature'], ['lieux', 'Lieux d’emploi'], ['revendications', 'Revendications'], ['concentration', 'Concentration', 'd'], ['temperature', 'Température', 'd'], ['contact', 'Temps de contact', 'd'],
    ['rincage', 'Rinçage'], ['modeEmploi', 'Mode d’emploi', 'd'], ['contactAlimentaire', 'Contact alimentaire'], ['nsf', 'Enregistrement NSF'], ['mention', 'Mention d’avertissement', 'mention'], ['pictos', 'Pictogrammes de danger', 'pictos'], ['phrasesH', 'Mentions de danger', 'd'],
    ['epi', 'Protections individuelles', 'epi'], ['incompatibilites', 'Ne jamais mélanger avec', 'd'], ['stockage', 'Stockage', 'd'], ['secours', 'Premiers secours', 'd'], ['urgence', 'Numéro d’appel d’urgence', 'd'], ['composition', 'Composition', 'd'],
    ['forme', 'Forme'], ['fabricant', 'Fabricant', 'd'], ['fournisseur', 'Fournisseur', 'd'], ['reference', 'Référence', 'd'], ['stock', 'Stock actuel'], ['seuil', 'Stock minimal', 'd'], ['fds', 'FDS'], ['ft', 'Fiche technique'], ['notes', 'Notes', 'd'], ['qr', 'QR code de la fiche', 'qr']],
  maintenance: [['nom', 'Produit', 'd'], ['nature', 'Nature'], ['famille', 'Famille'], ['usage', 'Usage', 'd'], ['materiel', 'Matériel qui l’emploie', 'd'], ['contactAlimentaire', 'Apte au contact alimentaire'], ['classeAlim', 'Classe alimentaire'],
    ['nsf', 'Certificat NSF'], ['caveVinif', 'Utilisation en cave de vinification'], ['revendications', 'Revendications'], ['temperature', 'Température d’emploi', 'd'], ['mention', 'Mention d’avertissement', 'mention'], ['pictos', 'Pictogrammes de danger', 'pictos'],
    ['phrasesH', 'Mentions de danger', 'd'], ['epi', 'Protections individuelles', 'epi'], ['incompatibilites', 'Ne jamais mélanger avec', 'd'], ['stockage', 'Stockage', 'd'], ['secours', 'Premiers secours', 'd'], ['urgence', 'Numéro d’appel d’urgence', 'd'],
    ['composition', 'Composition', 'd'], ['conditionnement', 'Conditionnement', 'd'], ['fabricant', 'Fabricant', 'd'], ['fournisseur', 'Fournisseur', 'd'], ['reference', 'Référence', 'd'], ['stock', 'Stock actuel'], ['seuil', 'Stock minimal', 'd'],
    ['fds', 'FDS'], ['ft', 'Fiche technique'], ['champs', 'Champs personnalisés', 'd'], ['notes', 'Notes', 'd'], ['qr', 'QR code de la fiche', 'qr']],
  intrants: [['nom', 'Produit', 'd'], ['nature', 'Famille'], ['famille', 'Catégorie'], ['dose', 'Dose d’emploi', 'd'], ['revendications', 'Revendications compatibles', 'd'], ['bio', 'Utilisable en bio'], ['allergenes', 'Allergènes'], ['composition', 'Composition', 'd'], ['so2', 'Teneur en SO₂', 'd'],
    ['stock', 'Stock actuel'], ['lots', 'Lots en stock', 'd'], ['dluo', 'Prochaine DDM'], ['conservation', 'Conservation', 'd'], ['stockage', 'Stockage', 'd'], ['mention', 'Mention d’avertissement', 'mention'], ['pictos', 'Pictogrammes de danger', 'pictos'], ['phrasesH', 'Mentions de danger', 'd'],
    ['epi', 'Protections individuelles', 'epi'], ['incompatibilites', 'Ne jamais mélanger avec', 'd'], ['secours', 'Premiers secours', 'd'], ['urgence', 'Numéro d’appel d’urgence', 'd'], ['forme', 'Forme'], ['conditionnement', 'Conditionnement', 'd'], ['fabricant', 'Fabricant', 'd'], ['fournisseur', 'Fournisseur', 'd'],
    ['reference', 'Référence', 'd'], ['fds', 'FDS'], ['ft', 'Fiche technique'], ['notes', 'Notes', 'd'], ['qr', 'QR code de la fiche', 'qr']],
};
const LP_GROUPES = {
  hygiene: [['', 'Sans regroupement'], ['lieux', 'Lieu d’emploi'], ['nature', 'Nature'], ['fournisseur', 'Fournisseur'], ['fabricant', 'Fabricant'], ['mention', 'Danger']],
  maintenance: [['', 'Sans regroupement'], ['famille', 'Famille'], ['nature', 'Nature'], ['materiel', 'Matériel qui l’emploie'], ['classeAlim', 'Classe alimentaire'], ['fournisseur', 'Fournisseur'], ['fabricant', 'Fabricant'], ['mention', 'Danger']],
  intrants: [['', 'Sans regroupement'], ['nature', 'Famille'], ['famille', 'Catégorie'], ['fournisseur', 'Fournisseur'], ['fabricant', 'Fabricant'], ['mention', 'Danger']],
};
const LP_TRIS = [['nom', 'Par nom'], ['danger', 'Les plus dangereux d’abord']];
const LP_COLONNES = [2, 3, 4]; // vignettes par ligne
const LP_MODELES_MAX = 60; const LP_NOM_MAX = 60; const LP_TITRE_MAX = 120; const LP_CONSIGNES_MAX = 1200; const LP_PIED_MAX = 60; const LP_URGENCE_MAX = 200;
const LP_URGENCE_DEFAUT = 'Urgences : 15 (SAMU) ou 112';
const lpChampDef = (dom, id) => { const c = LP_CHAMPS[lpDomaine(dom)].find((x) => x[0] === id); return c ? { id: c[0], label: c[1], nature: c[2] || '' } : null; };

// ---------- réglage d'une liste ----------
const lpDefaut = (dom) => ({
  forme: 'tableau', champs: lpDomaine(dom) === 'intrants' ? ['nom', 'nature', 'fournisseur', 'dose', 'allergenes', 'stock', 'dluo', 'fds'] : lpDomaine(dom) === 'maintenance' ? ['nom', 'nature', 'usage', 'classeAlim', 'contactAlimentaire', 'pictos', 'epi', 'fds'] : ['nom', 'nature', 'lieux', 'concentration', 'rincage', 'pictos', 'epi', 'fds'],
  groupe: '', tri: 'nom', filtres: { lieu: '', nature: '', famille: '', fournisseur: '', rev: '', stock: false, inactifs: false }, ids: null, exclus: [], colonnes: 2,
  titre: '', consignes: '', urgence: '', reference: '', version: '', logo: true, miseEnPage: impDefaut(), couleur: cpDefaut(), planche: null,
});
// réglage lisible : une valeur inconnue (version plus récente, saisie abîmée) revient à la valeur par défaut ; l'élément gardé n'est pas modifié
function lpReglageNorm(dom, x) {
  const D = lpDomaine(dom); const d = lpDefaut(D); const o = x && typeof x === 'object' ? x : {};
  const txt = (v, n) => String(v == null ? '' : v).slice(0, n); const ids = (L) => uniq((Array.isArray(L) ? L : []).filter((i) => typeof i === 'string' && i));
  const champs = uniq((Array.isArray(o.champs) ? o.champs : d.champs).filter((c) => lpChampDef(D, c))); const f = o.filtres && typeof o.filtres === 'object' ? o.filtres : {};
  return {
    forme: LP_FORMES.some((y) => y.id === o.forme) ? o.forme : d.forme, champs: champs.includes('nom') ? champs : ['nom', ...champs],
    groupe: LP_GROUPES[D].some((g) => g[0] === o.groupe) ? o.groupe : '', tri: LP_TRIS.some((t) => t[0] === o.tri) ? o.tri : 'nom',
    filtres: { lieu: txt(f.lieu, 80), nature: txt(f.nature, 80), famille: txt(f.famille, 40), fournisseur: txt(f.fournisseur, 120), rev: txt(f.rev, 80), stock: !!f.stock, inactifs: !!f.inactifs },
    ids: Array.isArray(o.ids) ? ids(o.ids) : null, exclus: ids(o.exclus), colonnes: LP_COLONNES.includes(Number(o.colonnes)) ? Number(o.colonnes) : d.colonnes,
    titre: txt(o.titre, LP_TITRE_MAX), consignes: txt(o.consignes, LP_CONSIGNES_MAX), urgence: txt(o.urgence, LP_URGENCE_MAX), reference: txt(o.reference, LP_PIED_MAX), version: txt(o.version, LP_PIED_MAX),
    logo: o.logo !== false, miseEnPage: impReglageNorm(o.miseEnPage), couleur: cpReglageNorm(D, o.couleur, o[CP_COPIE]), // 0.168.0-alpha.1 : couleurs des produits (16cw) ; 0.202.0-alpha.1 : second critère relu de sa copie
    planche: o.planche && typeof o.planche === 'object' ? { ...etiqPersoNorm(o.planche), contour: !!o.planche.contour } : null, // 0.182.0-alpha.1 : gabarit de la planche d'étiquettes
  };
}
const lpEgal = (dom, a, b) => JSON.stringify(lpReglageNorm(dom, a)) === JSON.stringify(lpReglageNorm(dom, b));

// ---------- modèles prêts (dans le code) ----------
const LP_MODELES = {
  hygiene: [
    { id: 'complete', nom: 'Liste complète', forme: 'tableau', champs: ['nom', 'nature', 'lieux', 'concentration', 'contact', 'rincage', 'pictos', 'epi', 'fds'], miseEnPage: { orientation: 'paysage' } },
    { id: 'affiche', nom: 'Affiche du local produits', forme: 'affiche', champs: ['nom', 'pictos', 'mention', 'epi', 'concentration', 'contact', 'rincage', 'incompatibilites'], tri: 'danger', urgence: LP_URGENCE_DEFAUT },
    { id: 'vignettes', nom: 'Vignettes des bidons', forme: 'vignettes', champs: ['nom', 'pictos', 'mention', 'epi', 'concentration', 'contact', 'rincage', 'qr'], colonnes: 2, logo: false },
    { id: 'lieux', nom: 'Liste par lieu d’emploi', forme: 'rubriques', champs: ['nom', 'nature', 'pictos', 'epi', 'concentration', 'rincage', 'modeEmploi'], groupe: 'lieux' },
    { id: 'audit', nom: 'Liste pour un audit', forme: 'tableau', champs: ['nom', 'fabricant', 'fournisseur', 'reference', 'revendications', 'contactAlimentaire', 'fds', 'ft'], groupe: 'nature', miseEnPage: { orientation: 'paysage' } },
  ],
  maintenance: [
    { id: 'complete', nom: 'Liste complète', forme: 'tableau', champs: ['nom', 'nature', 'usage', 'contactAlimentaire', 'classeAlim', 'pictos', 'epi', 'stock', 'fds'], miseEnPage: { orientation: 'paysage' } },
    { id: 'affiche', nom: 'Affiche de l’atelier', forme: 'affiche', champs: ['nom', 'pictos', 'mention', 'epi', 'usage', 'contactAlimentaire', 'incompatibilites'], tri: 'danger', urgence: LP_URGENCE_DEFAUT },
    { id: 'vignettes', nom: 'Vignettes des contenants', forme: 'vignettes', champs: ['nom', 'pictos', 'mention', 'epi', 'usage', 'classeAlim', 'qr'], colonnes: 2, logo: false },
    { id: 'materiel', nom: 'Liste par matériel', forme: 'rubriques', champs: ['nom', 'nature', 'usage', 'classeAlim', 'reference', 'pictos'], groupe: 'materiel' },
    { id: 'audit', nom: 'Liste pour un audit', forme: 'tableau', champs: ['nom', 'fabricant', 'reference', 'classeAlim', 'nsf', 'caveVinif', 'revendications', 'fds', 'ft'], groupe: 'famille', miseEnPage: { orientation: 'paysage' } },
  ],
  intrants: [
    { id: 'complete', nom: 'Liste complète', forme: 'tableau', champs: ['nom', 'nature', 'fournisseur', 'dose', 'allergenes', 'stock', 'dluo', 'pictos', 'fds'], miseEnPage: { orientation: 'paysage' } },
    { id: 'affiche', nom: 'Affiche du local produits', forme: 'affiche', champs: ['nom', 'pictos', 'mention', 'epi', 'dose', 'conservation', 'incompatibilites'], tri: 'danger', urgence: LP_URGENCE_DEFAUT },
    { id: 'vignettes', nom: 'Vignettes des sacs et bidons', forme: 'vignettes', champs: ['nom', 'nature', 'pictos', 'mention', 'epi', 'dose', 'allergenes', 'qr'], colonnes: 2, logo: false },
    { id: 'famille', nom: 'Liste par famille', forme: 'rubriques', champs: ['nom', 'fournisseur', 'dose', 'stock', 'revendications'], groupe: 'nature' },
    { id: 'audit', nom: 'Liste pour un audit', forme: 'tableau', champs: ['nom', 'fabricant', 'fournisseur', 'reference', 'revendications', 'bio', 'allergenes', 'fds', 'ft'], groupe: 'famille', miseEnPage: { orientation: 'paysage' } },
  ],
};
const lpModelesExpl = (db, dom) => (db && Array.isArray(db.listesProduits) ? db.listesProduits : []).filter((m) => m && m.id && m.domaine === lpDomaine(dom));
// modèles proposés : les prêts, puis ceux de l'exploitation — { id, nom, pret, reglage }
const lpModeles = (db, dom) => [...LP_MODELES[lpDomaine(dom)].map((m) => ({ id: m.id, nom: m.nom, pret: true, reglage: lpReglageNorm(dom, m) })),
  ...lpModelesExpl(db, dom).map((m) => ({ id: m.id, nom: String(m.nom || ''), pret: false, reglage: lpReglageNorm(dom, m) }))];
const lpModeleDe = (db, dom, id) => lpModeles(db, dom).find((m) => m.id === id) || null;
const lpPeutEnregistrer = (db, uid, dom) => LP_DOMAINES[lpDomaine(dom)].modules.some((m) => niveauModule(db, uid, m) === 'ecriture');
function lpModeleSave(db, dom, s, id, uid, maintenant) {
  const D = lpDomaine(dom); s = s || {}; const nom = String(s.nom || '').trim().replace(/\s+/g, ' ');
  if (!nom) return fail('Indiquez le nom du modèle.', { champ: 'nom' });
  if (nom.length > LP_NOM_MAX) return fail(`Nom du modèle : ${LP_NOM_MAX} caractères au plus.`, { champ: 'nom' });
  const cle = (t) => norm(String(t || '')).trim();
  if (LP_MODELES[D].some((m) => cle(m.nom) === cle(nom))) return fail('Ce nom est celui d’un modèle prêt : choisissez-en un autre.', { champ: 'nom' });
  if (!Array.isArray(db.listesProduits)) db.listesProduits = [];
  const av = id ? db.listesProduits.find((m) => m && m.id === id && m.domaine === D) : null; if (id && !av) return fail('Modèle introuvable.');
  if (lpModelesExpl(db, D).some((m) => m.id !== id && cle(m.nom) === cle(nom))) return fail('Un modèle porte déjà ce nom.', { champ: 'nom' });
  if (!av && lpModelesExpl(db, D).length >= LP_MODELES_MAX) return fail(`Au plus ${LP_MODELES_MAX} modèles de liste.`);
  const r = lpReglageNorm(D, s.reglage); const le = maintenant || new Date().toISOString();
  // données inconnues ici (version plus récente) : gardées en fin de liste
  const inconnus = av && Array.isArray(av.champs) ? av.champs.filter((c) => typeof c === 'string' && !lpChampDef(D, c)) : [];
  // 0.202.0-alpha.1 : second critère de couleur aussi gardé à côté (une version antérieure ne réécrit que le réglage principal)
  const item = { domaine: D, nom, ...r, ...cpCopieChamp(r.couleur, av), champs: [...r.champs, ...inconnus], maj: le, majPar: uid || '' };
  if (av) { Object.assign(av, item); return okr({ id: av.id }); }
  const n = nid(db, 'lp'); db.listesProduits.push({ id: n, ...item, par: uid || '', le }); return okr({ id: n });
}
function lpModeleDelete(db, id) {
  const L = Array.isArray(db.listesProduits) ? db.listesProduits : []; const i = L.findIndex((m) => m && m.id === id); if (i < 0) return fail('Modèle introuvable.');
  L.splice(i, 1); return okr();
}
// droits : un modèle change avec l'écriture sur le module de ses produits — domaine refusé, ou ''
function lpGardeRefus(avant, apres, ecr) {
  const A = Array.isArray(avant) ? avant : []; const B = Array.isArray(apres) ? apres : []; const ids = uniq([...A, ...B].filter(Boolean).map((x) => x.id));
  for (const id of ids) {
    const a = A.find((x) => x && x.id === id); const b = B.find((x) => x && x.id === id); if (JSON.stringify(a || null) === JSON.stringify(b || null)) continue;
    for (const x of [a, b]) if (x && !((LP_DOMAINES[x.domaine] || { modules: ['params'] }).modules.some(ecr))) return x.domaine || 'params';
  }
  return '';
}

// ---------- valeurs d'un produit ----------
const lpProduits = (db, dom) => (lpDomaine(dom) === 'intrants' ? db.produits || [] : lpDomaine(dom) === 'maintenance' ? produitsMaint(db) : hygListe(db)).filter((p) => p && p.id);
const lpProduit = (db, dom, id) => (lpDomaine(dom) === 'intrants' ? (db.produits || []).find((p) => p && p.id === id) || null : lpDomaine(dom) === 'maintenance' ? maintProdDef(db, id) : hygDef(db, id));
const lpActif = (dom, p) => (lpDomaine(dom) !== 'hygiene' ? p.actif !== false : !p.archive);
const lpNature = (dom, p) => (lpDomaine(dom) === 'intrants' ? p.famille : lpDomaine(dom) === 'maintenance' ? p.nature : p.type) || '';
const lpNatures = (dom) => (lpDomaine(dom) === 'intrants' ? lpFamillesIntrants() : lpDomaine(dom) === 'maintenance' ? PMAINT_NATURES : HYG_TYPES);
const lpFamille = (dom, p) => (lpDomaine(dom) === 'intrants' ? p.categorie || '' : maintFamille(p));
const lpFournisseurDe = (db, dom, p) => (lpDomaine(dom) === 'intrants' ? (p.fournisseurId ? (((db.fournisseurs || []).find((x) => x && x.id === p.fournisseurId) || {}).nom || '') : '') : String(p.fournisseur || '')).trim();
const lpEpiTexte = (p) => [(p.epi || []).map((x) => hygLib(HYG_EPI, x)).join(', '), p.epiConditions].filter(Boolean).join(' ; ');
function lpValeurs(db, dom, p, today) {
  const auj = today || todayISO(); if (lpDomaine(dom) === 'intrants') return lpValeursIntrant(db, p, auj);
  if (lpDomaine(dom) === 'maintenance') return { ...maintProduitValeurs(db, p, auj), secours: p.secours || '' };
  const ft = derniereRevision(hygDocs(db, p.id, 'ft')) || (isoOK(p.ftDate) ? p.ftDate : ''); const nFt = hygDocs(db, p.id, 'ft').length;
  return {
    nom: p.nom || '', nature: p.type ? hygLib(HYG_TYPES, p.type) : '', lieux: hygProduitLieux(p).length ? hygLieuxTexte(hygProduitLieux(p)) : 'Partout', revendications: lpRevTexte(db, p), concentration: hygPlage(p), temperature: p.temperature || '', contact: p.contact || '',
    rincage: p.rincage === 'oui' ? 'Obligatoire, à l’eau potable' : p.rincage === 'non' ? 'Sans rinçage' : '', modeEmploi: p.modeEmploi || '', contactAlimentaire: p.contactAlimentaire ? 'Apte (après rinçage)' : '', nsf: nsfAnnonce(p) ? [nsfCodes(p).join(', '), nsfNumero(p) ? `n° ${nsfNumero(p)}` : '', nsfEtat(db, p, auj).label].filter(Boolean).join(' · ') : '', mention: p.mention ? hygLib(HYG_MENTIONS, p.mention) : '',
    pictos: (p.pictos || []).map((c) => hygLib(HYG_PICTOS, c)).join(', '), phrasesH: p.phrasesH || '', epi: lpEpiTexte(p), incompatibilites: p.incompatibilites || '', stockage: p.stockage || '', secours: p.secours || '', urgence: p.urgence || '',
    composition: p.composition || '', forme: p.forme ? hygLib(HYG_FORMES, p.forme) : '', fabricant: p.fabricant || '', fournisseur: p.fournisseur || '', reference: p.reference || '', fds: hygFdsEtat(db, p, auj).label,
    ft: nFt ? (ft ? `FT du ${fmtDate(ft)}` : 'FT jointe') : 'pas de FT', notes: p.notes || '',
    stock: hygStockTexte(db, p), seuil: hygSuivi(p) && hasNum(p.seuil) ? `${fmt(p.seuil, 2)} ${hygLib(HYG_UNITES, p.unite)}` : '', // 0.172.0-alpha.1
  };
}
// revendications d'un produit d'hygiène : ce qui est autorisé partout, puis les restrictions ; rien de renseigné = vide
const lpRevTexte = (db, p) => { if (!hygRevRenseigne(p)) return ''; const ok = hygQualifsExploitation(db).filter((q) => hygRevStatut(p, q) === 'partout').map(qLabel); return [ok.length ? `Autorisé partout (${ok.join(', ')})` : '', ...hygRevPastilles(db, p).map((x) => x.texte)].filter(Boolean).join(' ; '); };
const lpDangerRang = (p) => (p.mention === 'danger' ? 0 : p.mention === 'attention' ? 1 : (p.pictos || []).length ? 2 : 3);

// ---------- produits retenus, regroupement ----------
const lpFournisseurs = (db, dom) => uniq(lpProduits(db, dom).map((p) => lpFournisseurDe(db, dom, p)).filter(Boolean)).sort((a, b) => a.localeCompare(b, 'fr'));
// produits qui passent les filtres (avant les cases cochées ou décochées une à une)
function lpFiltres(db, dom, reglage) {
  const D = lpDomaine(dom); const r = lpReglageNorm(D, reglage); const f = r.filtres; const hyg = D === 'hygiene'; const stock = (p) => (D === 'intrants' ? lpStockIntrant(db, p.id) > 0 : p.suiviStock && maintStock(db, p.id) > 0);
  return lpProduits(db, D).filter((p) => (f.inactifs || lpActif(D, p)) && (!f.nature || lpNature(D, p) === f.nature) && (!f.fournisseur || norm(lpFournisseurDe(db, D, p)).trim() === norm(f.fournisseur).trim())
    && (hyg ? hygProduitDansLieu(p, f.lieu) : (!f.famille || lpFamille(D, p) === f.famille) && (!f.stock || stock(p))) && (!f.rev || ['partout', 'horsChai'].includes(lpRevStatut(db, D, p, f.rev))))
    .sort((a, b) => (r.tri === 'danger' ? lpDangerRang(a) - lpDangerRang(b) : 0) || String(a.nom).localeCompare(String(b.nom), 'fr'));
}
const lpCoche = (reglage, id) => (Array.isArray(reglage.ids) ? reglage.ids.includes(id) : !(reglage.exclus || []).includes(id));
// cocher ou décocher un produit : la liste choisie à la main reste telle quelle, sinon le produit est exclu de la liste automatique
const lpCocher = (reglage, id, oui) => (Array.isArray(reglage.ids) ? { ids: oui ? uniq([...reglage.ids, id]) : reglage.ids.filter((x) => x !== id) } : { exclus: oui ? (reglage.exclus || []).filter((x) => x !== id) : uniq([...(reglage.exclus || []), id]) });
// rubriques d'un produit : [clé, titre, rang] (un produit peut figurer sous plusieurs lieux ou matériels)
function lpGroupesDe(db, dom, groupe, p, v) {
  const rien = (t) => [['~', t, 9999]]; const seul = (id, t, rang) => [[String(id), t, rang == null ? 0 : rang]];
  if (groupe === 'lieux') { const L = hygProduitLieux(p); return L.length ? L.map((z) => [z, hygLieuNom(z), HYG_ZONES.findIndex((x) => x[0] === z)]) : [['*', 'Tous les lieux', -1]]; }
  if (groupe === 'materiel') { const L = (p.equipementIds || []).map((e) => [e, lbl(db, 'equipements', e), 0]).filter((x) => x[1]); return L.length ? L : rien('Aucun matériel précisé'); }
  if (groupe === 'mention') return p.mention ? seul(p.mention, v.mention, lpDangerRang(p)) : seul('-', 'Sans mention d’avertissement', 3);
  if (groupe === 'nature') { const n = lpNature(dom, p); const L = lpNatures(dom); return n ? seul(n, v.nature, L.findIndex((x) => x[0] === n)) : rien(lpDomaine(dom) === 'intrants' ? 'Famille non précisée' : 'Nature non précisée'); }
  if (groupe === 'classeAlim') { const c = maintClasse(p); return c ? seul(c, hygLib(PMAINT_CLASSES, c), PMAINT_CLASSES.findIndex((x) => x[0] === c)) : rien('Classe alimentaire non précisée'); }
  if (groupe === 'famille' && lpDomaine(dom) === 'intrants') return seul(p.categorie || '', v.famille, Object.keys(CATEGORIES).indexOf(p.categorie));
  if (groupe === 'famille') return seul(maintFamille(p), v.famille, maintFamille(p) === 'maintenance' ? 0 : 1);
  if (groupe === 'fournisseur') return v.fournisseur ? seul(norm(v.fournisseur).trim(), v.fournisseur) : rien('Fournisseur non précisé');
  if (groupe === 'fabricant') return v.fabricant ? seul(norm(v.fabricant).trim(), v.fabricant) : rien('Fabricant non précisé');
  return seul('', '');
}
// titres de rubrique saisis par l'exploitation (jamais traduits)
const LP_GROUPES_DONNEES = ['materiel', 'fournisseur', 'fabricant'];
// contenu de la liste : { champs, groupes [{ cle, titre, donnee, lignes [{ id, p, v }] }], n (produits différents) }
function lpListe(db, dom, reglage, today) {
  const D = lpDomaine(dom); const r = lpReglageNorm(D, reglage); const auj = today || todayISO(); const P = lpFiltres(db, D, r).filter((p) => lpCoche(r, p.id)); const G = new Map();
  P.forEach((p) => { const v = lpValeurs(db, D, p, auj); lpGroupesDe(db, D, r.groupe, p, v).forEach(([cle, titre, rang]) => { if (!G.has(cle)) G.set(cle, { cle, titre, rang, donnee: LP_GROUPES_DONNEES.includes(r.groupe) && cle !== '~', lignes: [] }); G.get(cle).lignes.push({ id: p.id, p, v, cp: cpDe(db, D, p, r.couleur, r.groupe === 'lieux' ? cle : ''), teintes: cpTeintes(db, D, p, r.couleur, r.groupe === 'lieux' ? cle : '') }); }); });
  return { domaine: D, reglage: r, champs: r.champs.map((c) => lpChampDef(D, c)), groupes: [...G.values()].sort((a, b) => a.rang - b.rang || String(a.titre).localeCompare(String(b.titre), 'fr')), n: P.length, legende: cpLegende(db, D, [...G.values()].flatMap((g) => g.lignes.map((l) => l.cp)), r.couleur), legendes: cpLegendes(db, D, [...G.values()].flatMap((g) => g.lignes.map((l) => l.teintes)), r.couleur) /* 0.202.0-alpha.1 : une légende par critère */ };
}
const LP_TITRES = { hygiene: 'Produits d’hygiène', maintenance: 'Produits de maintenance et consommables', intrants: 'Intrants' };
const lpTitre = (dom, r) => String((r && r.titre) || '').trim() || LP_TITRES[lpDomaine(dom)];

// ---------- fichier à télécharger (tableur, CSV) : une ligne par produit et par rubrique, pictogrammes et protections en toutes lettres ----------
function lpTable(db, dom, reglage, today) {
  const T = lpListe(db, dom, reglage, today); const C = T.champs.filter((c) => c.nature !== 'qr'); const g = T.reglage.groupe; const gl = g ? (LP_GROUPES[T.domaine].find((x) => x[0] === g) || ['', ''])[1] : '';
  const avecG = !!g && !(g === 'mention' ? C.some((c) => c.id === 'mention') : g !== 'lieux' && g !== 'materiel' && C.some((c) => c.id === g));
  return { titre: lpTitre(T.domaine, T.reglage), n: T.n, headers: [...(avecG ? [`Rubrique : ${gl}`] : []), ...C.map((c) => c.label)], rows: T.groupes.flatMap((x) => x.lignes.map((l) => [...(avecG ? [x.titre] : []), ...C.map((c) => l.v[c.id] == null ? '' : l.v[c.id])])), fonds: T.groupes.flatMap((x) => x.lignes.map((l) => (l.cp && l.cp.length ? (T.reglage.couleur.etendue === 'fond' ? cpFond(l.cp[0].couleur) : l.cp[0].couleur) : ''))), bandeau: T.reglage.couleur.etendue === 'bandeau', bandes: T.reglage.couleur.bandeau ? T.groupes.flatMap((x) => x.lignes.map((l) => (l.teintes.bandeau.length ? l.teintes.bandeau[0].couleur : ''))) : null /* 0.202.0-alpha.1 : couleur du bandeau dans la colonne du nom, sur le fond de la ligne */, legendes: T.legendes, colNom: (avecG ? 1 : 0) + C.findIndex((c) => c.id === 'nom'), legende: T.legende, natures: [...(avecG ? [T.groupes.some((x) => x.donnee) ? 'd' : ''] : []), ...C.map((c) => c.nature)] };
}
// feuille « Informations » du tableur : ce qui entoure la liste sur le papier
function lpInfos(dom, reglage, n, today) {
  const r = lpReglageNorm(dom, reglage); return [['Titre', lpTitre(dom, r)], ['Produits', n], ['Date', fmtDate(today || todayISO())], ['Consignes', r.consignes.trim()], ['Urgences', r.urgence.trim()], ['Référence du document', r.reference.trim()], ['Version', r.version.trim()]].filter((x) => x[1] !== '');
}

// ---------- QR code d'un produit : lien vers sa fiche (Œnotrack en ligne) ou code seul, comme les étiquettes de cuve ----------
const QR_PRODUIT_PREFIXE = 'OENOTRACK:PRODUIT:'; const LP_QR_DOM = { h: 'hygiene', m: 'maintenance', i: 'intrants' };
const lpQrId = (dom, id) => `${lpDomaine(dom)[0]}.${id}`;
const lpQrIdLire = (s) => { const m = /^([hmi])\.([\w.-]{1,80})$/i.exec(String(s || '').trim()); return m ? { domaine: LP_QR_DOM[m[1].toLowerCase()], id: m[2] } : null; };
const lienProduit = (base, dom, id) => `${String(base || '').trim().replace(/#.*$/, '')}#produit=${encodeURIComponent(lpQrId(dom, id))}`;
const lienProduitLire = (hash) => { const m = /(?:^|&)produit=([^&]+)/.exec(String(hash || '').replace(/^#/, '')); if (!m) return null; try { return lpQrIdLire(decodeURIComponent(m[1])); } catch (e) { return null; } };
const lpQrTexte = (db, dom, id, baseDefaut) => { const q = qrReglages(db); const base = q.base || baseDefaut || ''; return q.mode === 'lien' && qrBaseValide(base) ? lienProduit(base, dom, id) : `${QR_PRODUIT_PREFIXE}${lpQrId(dom, id)}`; };
