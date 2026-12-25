/* ============ DROITS LIMITÉS À UN SITE : guide, visite, recherche des réglages (0.201.0-alpha.1) ============
   Moteur : 34f-sites-droits.js. Proposés seulement quand l'exploitation a plusieurs sites. */
{
  const plusieursSites = (db) => ((db && db.sites) || []).filter((s) => s && s.id).length > 1;
  const cibleComptes = '[data-utilisateurs] || [data-activation] || [data-params-item="utilisateurs"] || [data-params-rubrique="utilisateurs"] .params-retour';
  GUIDES.push({ id: 'sites-droits', theme: 'equipe', modules: [], si: plusieursSites, titre: 'Limiter une personne à ses sites', resume: 'Chaque compte reçoit ses sites ; les autres sites sont en lecture seule ou masqués.', mots: 'site chai cuverie droit limiter restreindre compte utilisateur lecture seule masquer masqué autres sites équipe',
    etapes: [
      { titre: 'Choisir les sites d’une personne', texte: 'Paramètres › Utilisateurs & droits : « Modifier » un compte, puis « Sites de cette personne » › « Certains sites » et cochez ses sites. Son site habituel doit en faire partie. Un administrateur garde toujours tous les sites.', module: 'params', sub: 'utilisateurs', cible: cibleComptes },
      { titre: 'Ailleurs : lecture seule ou masqué', texte: '« Lecture seule » : les autres sites restent visibles, la saisie y est grisée avec sa raison. « Masqué » : leurs cuves, pesées, opérations, tâches d’hygiène et emplacements ne sont plus montrés ; un lot réparti sur plusieurs sites reste visible avec ses seules cuves permises.', module: 'params', sub: 'utilisateurs', cible: cibleComptes },
      { titre: 'Ce que voit la personne', texte: 'Un bandeau discret rappelle ses sites. Une saisie qui touche un autre site est refusée avec le nom du site ; un mouvement entre deux sites demande les deux. Traçabilité, registres et rapports restent complets, en lecture : un document partiel serait faux.' },
      { titre: 'Ce que ce réglage ne fait pas', texte: 'Comme les autres droits, il organise le travail : il ne protège pas d’une personne laissée seule devant le poste, et la synchronisation transporte toujours toute la base sur chaque appareil.' },
    ] });
  const c = VISITE_CHAPITRES.find((x) => x.id === 'params');
  if (c) c.etapes.push({ si: plusieursSites, cible: '[data-params-item="utilisateurs"]', ouvrir: '[data-params-retour]', titre: 'Sites de chaque personne', texte: 'Dans un compte, « Sites de cette personne » limite ses saisies à ses sites ; les autres sites sont en lecture seule ou masqués, au choix. Sans réglage, rien ne change.' });
  RECHERCHE_REGLAGES.push({ r: 'utilisateurs', l: 'Sites de chaque personne', m: 'site chai cuverie limiter restreindre droits lecture seule masquer masqué autres sites', c: '[data-utilisateurs] || [data-activation]' });
}
