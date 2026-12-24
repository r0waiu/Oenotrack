/* ============ GUIDES ET VISITE DES COMPLÉMENTS DE TRAÇABILITÉ (0.199.0-alpha.1) ============
   Étapes ajoutées aux guides et aux chapitres existants, et un guide : certificats des vendeurs. */
{
  const etape = (id, e) => { const g = GUIDES.find((x) => x.id === id); if (g) g.etapes.push(e); };
  etape('zones-futs', { titre: 'Fût prêté, consigné ou loué', texte: 'Cuverie › « 📦 Prêts et retours », ou la fiche d’un fût : à qui, depuis quand, retour prévu. Les caisses-palettes s’y notent aussi. « ✓ Rendu » garde la trace ; « Ma journée » rappelle un retour dont la date est arrivée.', module: 'cuverie', sub: 'plan', cible: '[data-mp-ouvrir]' });
  etape('controles-dossiers', { titre: 'Suivre les clients prévenus', texte: 'Dans un rappel gardé, « Suivre… » : notez pour chaque client la date, le moyen et la personne jointe ; l’avancement s’affiche (« 3 sur 7 prévenus »), la liste s’imprime. La conclusion se complète après coup, datée et signée, sans effacer la première.', module: 'trace', sub: 'rappel', cible: '[data-rappel] || [data-controles]' });
  etape('pesee-marc', { titre: 'Marcs de raisin', texte: 'Au carnet de pressoir et au pressurage des marcs rouges, « Marcs de raisin » : poids s’il est connu, destination (distillerie, compostage, méthanisation…), document. Sans pesée, une estimation est proposée et dite comme telle. Le registre des sous-produits la reprend.', module: 'pressoir', sub: 'marcs' });
  etape('declaration-recolte', { titre: 'Deux déclarations pour la même année', texte: 'Deux appareils hors ligne peuvent préparer chacun la leur : les deux s’affichent avec leur appareil et leur date. « Garder celle-ci » range l’autre ; elle n’est jamais effacée et peut être reprise.' });
  GUIDES.push({ id: 'certificats-vendeurs', theme: 'intrants', modules: ['pressoir', 'ops'], titre: 'Suivre les certificats bio des vendeurs', resume: 'Certificat de chaque vendeur de raisins, de moûts ou de vins : dates, rappel à la réception, synthèse à imprimer.', mots: 'certificat bio vendeur apporteur partenaire raisin moût vin attestation validité expiré',
    etapes: [
      { titre: 'Ranger le certificat', texte: 'Paramètres › Partenaires : ouvrez le partenaire, « Certificats et attestations » › « ＋ Document » : type, organisme, dates et fichier.', module: 'params', sub: 'apporteurs', cible: '[data-partenaires-num]' },
      { titre: 'À la réception', texte: 'Pesée, entrée de moûts ou réception de vin sous une revendication bio : sans certificat valable ce jour-là, un rappel s’affiche. La réception s’enregistre quand même.' },
      { titre: 'Avant un contrôle', texte: 'La conformité des lots et le bilan par revendication citent les réceptions sans certificat valable ; « Écarter… » demande un motif. La page Partenaires liste les certificats à renouveler et imprime la synthèse.', module: 'registres', cible: '[data-bilan-bio] || @onglets' },
    ] });
  const visite = (id, e) => { const c = VISITE_CHAPITRES.find((x) => x.id === id); if (c) c.etapes.push(e); };
  visite('cuverie', { cible: '[data-mp-ouvrir] || .sitebar', titre: 'Prêts et retours', texte: 'Fûts et caisses-palettes prêtés, consignés ou loués : à qui, depuis quand, retour prévu, et rappel dans « Ma journée ».', sub: 'plan' });
  visite('trace', { cible: '[data-rappel] || [data-controles] || @onglets', titre: 'Rappel d’un lot', texte: 'Clients livrés, liste à prévenir, clients prévenus un par un et conclusion complétée après coup.', sub: 'rappel' });
  visite('params', { cible: '[data-partenaires-num] || [data-params-menu]', titre: 'Certificats des partenaires', texte: 'Certificats bio et attestations des vendeurs de raisins, de moûts et de vins, avec leurs dates ; ceux à renouveler sont signalés.', sub: 'apporteurs' });
}
