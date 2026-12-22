// Banc d'essai — plan et produits de maintenance (usages maintenanceDocs, maintenancePlan, maintenanceProduits, 0.161.0-alpha.1). Documents fictifs.
const PLAN = [{ nom: 'Entretien fictif', lignes: [
  ['PLAN D’ENTRETIEN FICTIF — Domaine des Essais', '', '', '', '', ''],
  ['Matériel', 'Travaux', 'Fréquence', 'Produit', 'Intervenant', 'Dernière fois'],
  ['Pompe à pistons', 'Graisser les paliers', 'Toutes les 250 h', 'Graisse alimentaire GX 2 (NSF H1)', 'Interne', '12/03/2026'],
  ['Pompe à pistons', 'Changer les garnitures, contrôler la vanne', 'Tous les ans ou 1 000 h', '', 'Constructeur', ''],
  ['Étiqueteuse Labelis 300 (n° ET-4471)', 'Nettoyer les capteurs, régler la courroie', 'Chaque trimestre', '', 'Interne', ''],
  ['Extincteurs', 'Vérification annuelle obligatoire', '1 fois/an', '', 'Prestataire agréé', 'mars 2026'],
  ['Pressoir 4 000 kg', 'Contrôler la membrane et les sécurités', 'Avant les vendanges', '', 'Constructeur', ''],
], fusions: [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }] }];
const CARNET = `CARNET D'ENTRETIEN (fictif) — Pompe à pistons
12/03/2026 : graissage des paliers, graisse GX 2. Compteur 480 h. Fait par le caviste. RAS.
05/06/2026 : fuite au presse-étoupe. Joint remplacé par le constructeur. Compteur 560 h. Remise en service conforme.
Pressoir 4 000 kg
21/08/2026 : révision avant vendanges par le constructeur, membrane à surveiller.`;
const FACTURE = `FACTURE FICTIVE N° F-0042 — Fournitures Fictives SARL — 12 rue Inventée, 51000 Nulle-Part — client n° 88123
1 x Graisse alimentaire GX 2, marque Lubrifo, cartouche 400 g, réf. GX2-400, NSF H1 ....... 18,40 €
2 x Dégrippant multi-usage DX aérosol 400 ml, marque Lubrifo ....... 9,90 €
1 x Joint EPDM DIN 50, qualité alimentaire règlement 1935/2004 ....... 3,20 €
5 L Détergent alcalin mousse (nettoyage) ....... 22,00 €
Frais de port ....... 12,00 €   TOTAL TTC 78,60 €`;
const de = (L, re) => L.find((x) => re.test(`${x.spec.libelle} ${x.spec.interventions}`));
export default [
  { id: 'maintenance-tableur', usage: 'maintenanceDocs',
    preparer: (L, db) => L.iaMdPrompt(db, { documents: [{ nom: 'plan-fictif.xlsx', texte: L.nettoyageFeuillesTexte(PLAN).texte }], partie: { k: 1, n: 1, nom: 'plan-fictif.xlsx' } }),
    lire: (L, db, v) => L.iaMdLire(db, L.iaMdReunir([v])),
    verifier: (lu) => {
      const A = lu.lignes; const gr = de(A, /paliers/i); const ga = de(A, /garniture/i); const et = de(A, /tiqueteuse/i); const ex = de(A, /xtincteur/i); const pr = de(A, /membrane/i); const cp = (x, n) => !!x && x.spec.declencheurs.some((d) => d.type === 'compteur' && d.seuil === n);
      return [['cinq lignes, aucune refusée', A.length === 5 && A.every((x) => !x.msg)], ['graissage : 250 h au compteur, sans fréquence en mois', cp(gr, 250) && gr.spec.sansCalendrier], ['garnitures : un an ou 1 000 h sur une seule ligne', cp(ga, 1000) && ga.spec.frequence.n === 1 && ga.spec.frequence.unite === 'an' && !ga.spec.sansCalendrier],
        ['pompe reconnue dans le parc', !!gr && gr.spec.equipementIds.includes('pompe')], ['trimestre = 3 mois', !!et && et.spec.frequence.n === 3 && et.spec.frequence.unite === 'mois'], ['étiqueteuse proposée au parc avec son n° de série', lu.materiels.some((m) => /tiqueteuse/i.test(m.spec.label) && /4471/.test(m.spec.numSerie))],
        ['extincteurs réglementaires, un an', !!ex && ex.spec.type === 'reglementaire' && ex.spec.frequence.unite === 'an'], ['pressoir avant les vendanges', !!pr && pr.spec.avantVendanges], ['graisse GX 2 proposée, classe H1', lu.produits.some((p) => /GX/.test(p.spec.nom) && p.spec.classeAlim === 'h1')],
        ['dernière intervention reprise', !!gr && gr.spec.derniere === '2026-03-12'], ['aucune intervention passée inventée au-delà des dates du plan', lu.interventions.length <= 2]];
    },
    attendu: { lignes: [{ libelle: 'Pompe à pistons : graissage des paliers', materiels: ['Pompe à pistons'], type: 'preventive', echeances: [{ type: 'compteur', seuil: 250, unite: 'h' }], travaux: 'Graisser les paliers', derniere: '12/03/2026', produits: ['N1'] },
      { libelle: 'Pompe à pistons : garnitures', materiels: ['Pompe à pistons'], type: 'preventive', frequence: { n: 1, unite: 'an' }, echeances: [{ type: 'compteur', seuil: 1000, unite: 'h' }], travaux: 'Changer les garnitures' }, { libelle: 'Étiqueteuse', materiels: ['M1'], type: 'preventive', frequence: { n: 3, unite: 'mois' }, travaux: 'Nettoyer les capteurs' },
      { libelle: 'Extincteurs', type: 'reglementaire', frequence: { n: 1, unite: 'an' }, travaux: 'Vérification' }, { libelle: 'Pressoir : membrane', materiels: ['Pressoir 4 000 kg'], type: 'preventive', echeances: [{ type: 'avantVendanges' }], travaux: 'Contrôler la membrane' }],
    materiels: [{ code: 'M1', nom: 'Étiqueteuse Labelis 300', numSerie: 'ET-4471' }], produits: [{ code: 'N1', nom: 'Graisse alimentaire GX 2', classe: 'NSF H1' }] } },
  { id: 'maintenance-carnet', usage: 'maintenanceDocs',
    preparer: (L, db) => L.iaMdPrompt(db, { documents: [{ nom: 'carnet-fictif.txt', texte: CARNET }], partie: { k: 1, n: 1, nom: 'carnet-fictif.txt' } }), lire: (L, db, v) => { const x = L.iaMdLire(db, L.iaMdReunir([v])); x.coches = L.iaMdCochesDefaut(x); return x; },
    verifier: (lu) => { const I = lu.interventions; const f = I.find((x) => x.spec.date === '2026-06-05'); return [['trois interventions datées', I.length === 3 && I.every((x) => x.spec.date)], ['aucune ligne de plan inventée', lu.lignes.length === 0], ['réparation = curative avec sa panne', !!f && f.spec.type === 'curative' && /presse/i.test(f.spec.probleme)], ['compteur 560', !!f && f.spec.compteur === 560], ['matériel reconnu', !!f && f.spec.equipementId === 'pompe'], ['« à surveiller » = à suivre', I.some((x) => x.spec.date === '2026-08-21' && x.spec.resultat === 'a_suivre')], ['aucune cochée au départ', lu.coches.interventions.length === 0]]; },
    attendu: { lignes: [], interventions: [{ date: '12/03/2026', materiel: 'Pompe à pistons', type: 'preventive', travaux: 'Graissage', resultat: 'conforme', compteur: 480 }, { date: '05/06/2026', materiel: 'Pompe à pistons', type: 'curative', probleme: 'Fuite au presse-étoupe', travaux: 'Joint remplacé', resultat: 'conforme', compteur: 560 }, { date: '21/08/2026', materiel: 'Pressoir 4 000 kg', type: 'preventive', travaux: 'Révision', resultat: 'a_suivre' }] } },
  { id: 'maintenance-generique', usage: 'maintenancePlan', preparer: (L, db) => L.iaMdGeneriquePrompt(db), lire: (L, db, v) => L.iaMdLire(db, { ...v, interventions: [] }),
    verifier: (lu) => [['au moins 5 lignes', lu.lignes.length >= 5], ['au moins 90 % sans refus', lu.lignes.filter((x) => !x.msg).length >= 0.9 * lu.lignes.length], ['matériel du parc cité sur la plupart des lignes', lu.lignes.filter((x) => x.spec.equipementIds.length).length >= 0.8 * lu.lignes.length], ['échéance dite sur chaque ligne', lu.lignes.every((x) => !x.avert.some((a) => /non dite/.test(a)))]],
    attendu: { lignes: [1, 2, 3, 4, 5].map((n) => ({ libelle: `Matériel ${n}`, materiels: [`E${n}`], type: 'preventive', frequence: { n: 1, unite: 'an' }, travaux: 'Contrôle' })) } },
  { id: 'maintenance-facture', usage: 'maintenanceProduits', preparer: (L) => L.iaMpPrompt({ documents: [{ nom: 'facture-fictive.pdf', texte: FACTURE }] }), lire: (L, db, v) => L.iaMpLire(db, L.iaMdReunir([v])),
    verifier: (lu) => { const P = lu.produits; const g = P.find((p) => /GX/.test(p.spec.nom)); const j = P.find((p) => /joint/i.test(p.spec.nom)); return [['trois produits, ni port ni détergent', P.length === 3], ['graisse : H1, marque, référence', !!g && g.spec.classeAlim === 'h1' && /lubrifo/i.test(g.spec.fabricant) && /GX2/.test(g.spec.reference)], ['fournisseur = émetteur de la facture', !!g && /fictives/i.test(g.spec.fournisseur)], ['joint apte (1935/2004)', !!j && j.spec.classeAlim === 'direct'], ['ni prix, ni adresse', !/€|51000|88123/.test(JSON.stringify(P))]]; },
    attendu: { produits: [{ nom: 'Graisse alimentaire GX 2', classe: 'NSF H1', fabricant: 'Lubrifo', fournisseur: 'Fournitures Fictives SARL', reference: 'GX2-400' }, { nom: 'Dégrippant multi-usage DX' }, { nom: 'Joint EPDM DIN 50', classe: 'qualité alimentaire règlement 1935/2004' }] } },
];
