/* ============ GUIDES « COMMENT FAIRE ? » DU LOT 0.197 (0.197.0-alpha.1) ============
   Deux guides propres au lot, ajoutés à la bibliothèque (16za) : retrouver un document, matériel et contenants sur les plans.
   0.198.0-alpha.1 (audit E-m17) : chaque étape de « Matériel et contenants… » a sa cible (« Me montrer »). */
GUIDES.push(
  { id: 'retrouver-documents', theme: 'intrants', modules: ['intrants', 'equipements', 'hygiene'], titre: 'Retrouver une FDS, un certificat ou une notice', resume: 'FDS en vigueur un jour donné, certificat NSF et notices cherchés en ligne, marque commune aux trois listes.', mots: 'fds date audit archivée version nsf certificat notice manuel matériel marque fusion',
    etapes: [
      { titre: 'FDS en vigueur à une date', texte: 'Intrants › Fiches FT & FDS : « FDS à une date… » montre, pour chaque produit, la version que la cave avait en main ce jour-là, versions archivées comprises. Le même bouton se trouve dans les produits d’hygiène, les produits de maintenance et les pièces d’un audit.', module: 'intrants', sub: 'fiches', cible: '[data-fds-date-ouvrir]' },
      { titre: 'Certificat NSF en cours', texte: 'Sur la fiche d’un produit de maintenance ou d’hygiène classé NSF, « Chercher le certificat en cours » demande à l’assistant IA de le retrouver en ligne. Ouvrez la source, joignez le fichier, puis notez « ✓ Trouvé aujourd’hui ».', module: 'equipements' },
      { titre: 'Notices d’un matériel', texte: 'Sur la fiche d’un équipement qui a une marque ou un modèle, « Chercher les notices en ligne » rend des liens à ouvrir ; déposez ensuite le fichier téléchargé. Rien n’est enregistré sans vous.', module: 'equipements' },
      { titre: 'Une marque, trois listes', texte: 'Fiche d’une marque : « Marque commune » partage ses documents entre intrants, hygiène et maintenance ; « Réunir avec une autre fiche… » fusionne deux fiches de la même marque, l’ancien nom reste reconnu.', module: 'intrants', sub: 'fourn' },
    ] },
  { id: 'materiel-plans', theme: 'donnees', modules: ['params'], titre: 'Matériel et contenants sur les plans des bâtiments', resume: 'Placer un matériel ou un contenant sur un plan, choisir son icône et son numéro, reprendre un dessin pour la cuverie.', mots: 'plan bâtiment lieu matériel contenant icône numéro fond cuverie',
    etapes: [
      { titre: 'Placer un matériel ou un contenant', texte: 'Paramètres › Lieux › plan d’un bâtiment : le panneau « Éléments » propose, après les éléments à nettoyer, le matériel et les contenants du site. Choisissez-en un, puis touchez le plan.', module: 'params', sub: 'sites', clic: 1, cible: '[data-plan-nouveau] || [data-plans-lieux] || [data-lieux]' },
      { titre: 'Icône et numéro', texte: 'Touchez un élément placé : une icône au choix, et un numéro fixe qui ne change plus quand d’autres éléments sont ajoutés.', module: 'params', sub: 'sites', clic: 1, cible: '[data-plan-choix] || [data-plans-lieux] || [data-lieux]' },
      { titre: 'Reprendre le dessin pour la cuverie', texte: 'Cuverie, plan déverrouillé : le fond peut reprendre le dessin d’un bâtiment. C’est une copie : modifier l’un ne change pas l’autre.', module: 'cuverie', sub: 'plan', cible: '[data-plan-fond-ouvrir] || .planwrap || [data-cuverie-vide]' },
    ] },
);
