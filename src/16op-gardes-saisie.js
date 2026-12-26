/* ============ GARDES DE LA SAISIE ET DES RÉGLAGES (0.203.0-alpha.1, audit n° 5 : L6c-01, L6b-09) ============
   - seule cuve possible : quand une saisie n'a qu'un choix raisonnable (une seule cuve vide), il est fait dans l'état du formulaire et dit ;
   - comportement d'une opération créée par l'exploitation : une phrase dit ce qu'il compte et ne compte pas ; un nom qui parle d'un produit
     (« Sulfitage maison ») sur un comportement sans produit obligatoire est signalé ;
   - champs masqués qui font perdre une information : dits dans l'éditeur du formulaire ;
   - rappels de « Ma journée » coupés : combien de lignes ils cachent aujourd'hui.
   Rien n'est écrit dans la base. */

// cuves vides où verser une vendange ou un vin en fermentation : ni archivées, ni cadres à compartiments, ni en bois, ni remplies de liqueur
function cuvesVidesPour(db, R, sauf) {
  const S = Array.isArray(sauf) ? sauf : [sauf];
  return ((db && db.contenants) || []).filter((c) => c && !c.archive && !S.includes(c.id) && !contEstCadre(db, c) && !contEstBois(db, c)
    && !contParts(R, c.id).some((p) => p.vol > 0.005) && !liqEnContenant(R, c.id)).map((c) => c.id);
}
const cuveVideSeule = (db, R, sauf) => { const L = cuvesVidesPour(db, R, sauf); return L.length === 1 ? L[0] : ''; };

/* ---------- ce que compte un comportement ---------- */
const OP_BASES_COMPTE = {
  suivi: 'Volume : inchangé. Produits : comptés seulement si vous en saisissez ; sinon ni SO₂, ni sucre, ni sortie de stock.',
  intrant: 'Produits saisis : comptés (dose, cumul, SO₂, sortie de stock). Volume du vin : inchangé.',
  transfert: 'Volume déplacé et pertes : comptés. Produits : comptés seulement si vous en saisissez.',
  soutirage: 'Volume déplacé et pertes : comptés. Produits : comptés seulement si vous en saisissez.',
  debourbage: 'Volume déplacé et bourbes : comptés. Produits : comptés seulement si vous en saisissez.',
  filtration: 'Pertes : comptées. Produits : comptés seulement si vous en saisissez.',
  froid: 'Volume : inchangé. Produits : comptés seulement si vous en saisissez ; sinon ni SO₂, ni sucre, ni sortie de stock.',
  sortie: 'Volume sorti : retiré du stock et reporté dans la DRM. Aucun produit compté.',
  etape: 'Seul le stade du vin change : ni volume, ni produit compté.',
  assemblage: 'Volumes des cuves et pertes : comptés, un nouveau lot est créé. Produits : comptés seulement si vous en saisissez.',
  jaugeage: 'Volume de la cuve : corrigé d’après la mesure. Aucun produit compté.',
  reprise: 'Volume reçu : ajouté au stock, un lot est créé. Aucun produit compté.',
  preparation: 'Ingrédients et volume préparé : comptés. Rien n’est ajouté au vin tant que la préparation n’est pas utilisée.',
  degorgement: 'Flacons retirés du stock sur lattes, lot fini créé. Liqueur et matières sèches : comptées si vous les saisissez.',
  casse: 'Flacons : retirés du stock. Aucun produit compté.',
};
const opBaseCompte = (base) => OP_BASES_COMPTE[base] || '';
// nom qui parle d'un produit ajouté au vin ; un contrôle ou une mesure (« Contrôle sucres ») n'en ajoute pas
const OP_NOM_PRODUIT_RE = /sulfit|\bso2\b|so₂|soufre|mechage|sucr|chaptal|enrichiss|\bcollage|bentonit|levur|tanis|tanin|acidif|enzym|nutriment|nutrition|bacteri|ensemenc|\bcharbon|gomme arabique|copeau/;
const OP_NOM_MESURE_RE = /controle|mesure|releve|analyse|dosage|suivi|test|verif|prelev|degust/;
const OP_BASES_PRODUIT = ['intrant', 'preparation'];
function opNomSansProduit(label, base) {
  const n = norm(label); return !!n.trim() && !!base && !OP_BASES_PRODUIT.includes(base) && OP_NOM_PRODUIT_RE.test(n) && !OP_NOM_MESURE_RE.test(n);
}

/* ---------- champs masqués qui font perdre une information ---------- */
const FORM_MASQUES_AVERT = {
  pertes: 'Pertes masquées : elles ne seront plus saisies, le volume en cuve restera trop haut jusqu’au prochain jaugeage.',
  lignes: 'Intrants masqués : un produit ajouté pendant cette opération ne sera ni compté dans le vin, ni retiré du stock.',
  prepUses: 'Préparations masquées : une liqueur ou un levain versé ne sera ni compté dans le vin, ni retiré du stock.',
};
function formulaireMasquesAvert(type, cfg) {
  return Object.keys(FORM_MASQUES_AVERT).filter((k) => champStd(type, k) && champEffectif(cfg, type, k).vis === 'masque').map((k) => ({ k, msg: FORM_MASQUES_AVERT[k] }));
}

/* ---------- rappels de « Ma journée » coupés ----------
   → null (aucun coupé) | { off: [rubriques coupées], tous (toutes), n (lignes qu'elles montreraient aujourd'hui) } ; opts : ceux de maJournee */
function journeeRappelsCoupes(db, R, opts) {
  const r = suiviRappels(db); const off = JOURNEE_RAPPELS.filter((k) => r[k] === false); if (!off.length) return null;
  const st = (db && db.settings) || {}; const sans = { ...db, settings: { ...st, suiviSeuils: { ...(st.suiviSeuils || {}), rappels: undefined } } };
  const J = maJournee(sans, R, opts); const n = J.sections.filter((s) => off.includes(s.id)).reduce((a, s) => a + s.n, 0);
  return { off, tous: off.length === JOURNEE_RAPPELS.length, n };
}
