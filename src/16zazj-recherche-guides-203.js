/* ============ RECHERCHE DES GUIDES EN MOTS SIMPLES ; QUATRE GUIDES (0.203.0-alpha.1, audit n° 5, L6b-06) ============
   « j'ai cassé des bouteilles », « ajouter un salarié », « mot de passe oublié » ne trouvaient rien : il fallait les mots exacts du guide.
   La recherche lit maintenant :
   - sans les petits mots (« j'ai », « des », « faire », « comment »…) ;
   - les mots de la même famille (pluriel, « sulfiter » / « sulfitage ») ;
   - des mots courants (RECH_SYNONYMES : « bouteille » → flacon, « soufre » → sulfitage) ;
   - une faute légère, seulement quand le mot tapé n'existe nulle part ;
   et garde un guide qui répond à plus de la moitié des mots. Tout est dans le code : rien dans la base, rien d'envoyé. */
const RECH_VIDES = new Set(('a ai as au aux avec avoir c ce ces cet cette comment d dans de des deux du elle en est et etre fait faire faut il ils j je l la le les leur lui m ma mais me mes mon n ne nos notre nous on ou par pas plus pour pouvoir puis puisje qu quand que quel quelle qui quoi s sa se ses si sont suis sur ta te tes ton tout tous toute tu un une va veut veux vos votre vous y '
  + 'how do i to the an of my is are can what where when with for in from '
  + 'como el los las mi mis para por con una del que '
  + 'come il gli dei delle mio mia miei per di '
  + 'wie ich der die das den dem ein eine einen mein meine und zu fur mit ist kann von '
  + 'os as um uma meu minha meus com no na do da').split(/\s+/));
// mots tapés → mots des guides ; un mot tapé vaut aussi pour sa famille (rechFamille). Quelques mots d'autres langues mènent aux mêmes guides
const RECH_SYNONYMES = [
  ['bouteille bottle bottles botella botellas bottiglia bottiglie flasche flaschen garrafa garrafas', 'flacon flacons'], ['casser casse cassee brise briser perdu perdue broken', 'casse prelevement'],
  ['soufre soufrer so2 sulfite sulfites sulfiter metabisulfite sulphur sulfur azufre zolfo schwefel enxofre', 'sulfitage'],
  ['salarie employe saisonnier stagiaire collegue ouvrier collaborateur personne equipier embaucher recruter employee worker', 'utilisateur compte'],
  ['tromper trompe trompee faux fausse bourde rate ratee mistake wrong', 'erreur corriger'], ['effacer enlever retirer annuler undo delete', 'supprimer annuler'],
  ['oublie oublier oubliee perdu perdue egare forgot forgotten olvidado vergessen esquecido', 'oublie'], ['restaurer recuperer retrouver rendre revenir restore recover', 'restaurer restauration recuperer'],
  ['changer remplacer nouveau nouvelle neuf neuve change', 'changer autre nouveau remplacer'], ['donnees donnee base cave data datos daten dati dados', 'donnees sauvegarde base'], ['portable mobile smartphone phone', 'telephone'], ['pc mac tablette ipad', 'ordinateur appareil tablette'],
  ['sauver copie backup copier', 'sauvegarde'], ['drive cloud nuage', 'drive synchronisation'], ['synchro synchroniser', 'synchronisation'], ['ouiller ouillage', 'ouiller ouillage'],
  ['barrique barriques futs tonneau tonneaux fut barrel barrels', 'fut barrique'], ['plein remplir completer', 'plein ouillage remplir'],
  ['cahier livre registre registres', 'registre cahier'], ['douanier douane douanes fraudes fraude repression inspecteur inspection', 'douane controle'],
  ['vendre vente ventes vendu client clients', 'vente expedition vendre client'], ['raisin raisins vendange vendanges', 'raisin pesee vendange'], ['mettre mise embouteiller embouteillage tirer', 'mise mettre'],
  ['assembler assemblage melanger melange coupage', 'assemblage'], ['onglet onglets page pages menu ecran bouton module', 'page onglet ecran'], ['cacher masquer enlever disparu disparue', 'cacher masquer disparue'],
  ['debuter demarrer debut debutant', 'commencer debuter'], ['sucre sucrer chaptaliser chaptalisation', 'enrichissement sucre'], ['labo laboratoire resultat resultats', 'laboratoire resultats analyses'],
  ['nettoyer laver lavage menage cleaning', 'nettoyage'], ['reparer reparation panne entretien', 'maintenance panne entretien'], ['imprimante papier print', 'imprimer impression'], ['etiquette etiquettes', 'etiquette code'],
  ['commande livraison recevoir recu', 'reception arrivage'], ['peser poids balance camion', 'pesee balance'], ['mdp password contrasena passwort', 'mot de passe'], ['rappeler rappel retirer', 'rappel retrait'],
  ['facture prix cout', 'client destinataire'], ['prelevement gouter degustation deguster', 'degustation prelevement'], ['temperature densite releve releves', 'releve fermentation densite'], ['tache taches rappels', 'taches ma journee'],
  ['chef patron admin administrateur', 'administrateur compte'], ['part partir parti partie depart licencie quitte quitter', 'depart quitter desactiver'], ['excel tableur csv', 'tableur excel'], ['cadastre parcelle vigne vignes', 'parcelle vignoble'],
].map(([de, vers]) => [de.split(' '), vers.split(' ').filter((x) => x !== 'de' && x !== 'ma')]);
const RECH_DECOUPES = new Map(); // textes des guides déjà découpés (une frappe ne relit pas tout)
function rechDecouper(s) {
  const k = String(s || ''); const v = RECH_DECOUPES.get(k); if (v) return v; const L = norm(k).replace(/₂/g, '2').replace(/œ/g, 'oe').split(/[^a-z0-9]+/).filter(Boolean);
  if (k.length > 20) { if (RECH_DECOUPES.size > 6000) RECH_DECOUPES.clear(); RECH_DECOUPES.set(k, L); } return L;
}
// pluriel retiré ; deux mots de la même famille : même début, sur les trois quarts du plus court (au moins 5 lettres)
const rechSing = (m) => (m.length > 3 && /[sx]$/.test(m) ? m.slice(0, -1) : m);
function rechFamille(a, b) {
  const x = rechSing(a); const y = rechSing(b); if (x === y) return true; const court = Math.min(x.length, y.length); if (court < 5) return false;
  let n = 0; while (n < court && x[n] === y[n]) n += 1; return n >= 5 && n >= court * 0.75;
}
// nombre de fautes entre deux mots (lettre oubliée, ajoutée, changée ou deux lettres inversées), arrêté au-delà de max
function rechFautes(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1; const D = [];
  for (let i = 0; i <= a.length; i += 1) { D[i] = [i]; let bas = i; for (let j = 1; j <= b.length; j += 1) {
    if (i === 0) { D[0][j] = j; bas = 0; continue; }
    let v = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, D[i - 2][j - 2] + 1);
    D[i][j] = v; bas = Math.min(bas, v); } if (bas > max) return max + 1; }
  return D[a.length][b.length];
}
const RECH_POIDS = [10, 6, 4, 1.5]; // titre, mots-clés, résumé, texte des étapes
const RECH_CHAMPS = (g) => [[g.titre], [g.mots], [g.resume], (g.etapes || []).flatMap((e) => [e.titre, e.texte])];
// guides qui répondent à la recherche, du plus proche au plus lointain ; t = traduction de l'interface ; rangMax 1 : sans le texte des étapes
function guidesRecherche(L, q, t, rangMax) {
  const bruts = uniq(rechDecouper(q)); const mots = bruts.filter((m) => !RECH_VIDES.has(m) && (m.length > 1 || /\d/.test(m)));
  if (!bruts.length) return L; if (!mots.length) return [];
  const tr = typeof t === 'function' ? t : null; const nCh = rangMax === undefined ? 4 : rangMax >= 2 ? 4 : 3;
  const index = L.map((g) => RECH_CHAMPS(g).slice(0, nCh).map((T) => { const S = T.filter(Boolean); const x = S.concat(tr ? S.map((y) => tr(y)) : []); const M = uniq(x.flatMap(rechDecouper)); return { M, txt: ` ${M.join(' ')} ` }; }));
  const vocab = new Set(index.flatMap((I) => I.flatMap((c) => c.M))); RECH_SYNONYMES.forEach(([de]) => de.forEach((x) => vocab.add(x))); const V = [...vocab];
  // un mot tapé → ses formes : [mot, force] (lui-même, mots courants équivalents, sinon les mots connus à une ou deux fautes près)
  const formes = mots.map((m) => {
    const F = [[m, 1]]; const syn = (x, f) => RECH_SYNONYMES.forEach(([de, vers]) => { if (de.some((y) => y === x || rechSing(y) === rechSing(x) || (x.length >= 6 && rechFamille(x, y)))) vers.forEach((v) => F.push([v, f])); }); syn(m, 0.8);
    if (m.length >= 5 && !V.some((v) => v.includes(m) || rechFamille(v, m))) { const max = m.length >= 9 ? 2 : 1; let mieux = max; let P = [];
      V.forEach((v) => { if (v[0] !== m[0] || v.length < 4) return; const n = rechFautes(m, v, mieux); if (n < mieux) { mieux = n; P = [v]; } else if (n === mieux) P.push(v); });
      P.slice(0, 6).forEach((v) => { F.push([v, 0.7]); syn(v, 0.6); }); }
    return F;
  });
  const note = (c, m) => (c.M.includes(m) ? 1 : c.M.some((x) => rechSing(x) === rechSing(m)) ? 0.95 : m.length >= 3 && c.M.some((x) => x.startsWith(m)) ? 0.8 : c.M.some((x) => rechFamille(x, m)) ? 0.75 : m.length >= 4 && c.txt.includes(m) ? 0.4 : 0);
  const notes = formes.map((F) => index.map((I) => { let best = 0; let aussi = 0; I.forEach((c, k) => { const v = F.reduce((a, [m, f]) => Math.max(a, f * note(c, m)), 0) * RECH_POIDS[k]; if (v > 0) aussi += 1; best = Math.max(best, v); }); return best > 0 ? best + 0.3 * (aussi - 1) : 0; }));
  // un mot présent dans presque tous les guides (« cuve », « lot ») compte moins qu'un mot rare
  const rare = notes.map((N) => Math.log(1 + L.length / Math.max(1, N.filter(Boolean).length)) / Math.log(1 + L.length));
  // un tel mot n'est pas exigé non plus, sauf si la recherche n'a que des mots de ce genre
  const courant = notes.map((N) => N.filter(Boolean).length > L.length * 0.3); const exige = courant.every(Boolean) ? courant.map(() => true) : courant.map((x) => !x); const nExige = exige.filter(Boolean).length;
  const R = L.map((g, i) => { const V1 = notes.map((N) => N[i]); return { g, i, n: V1.filter((v, k) => v > 0 && exige[k]).length, total: V1.reduce((a, v, k) => a + v * rare[k], 0) }; })
    .filter((x) => x.n * 2 > nExige).sort((a, b) => b.total - a.total || b.n - a.n || a.i - b.i);
  // les guides très loin du meilleur ne sont pas montrés quand la recherche a plusieurs mots
  const haut = R.length ? R[0].total : 0; return R.filter((x) => mots.length < 2 || x.total >= haut * 0.3).map((x) => x.g);
}

/* ---------- quatre guides demandés tous les jours ---------- */
{
  const sauv = '[data-params-item="sauvegarde"] || [data-params-rubrique="sauvegarde"] .params-retour';
  const util = '[data-utilisateurs] || [data-activation] || [data-params-item="utilisateurs"] || [data-params-rubrique="utilisateurs"] .params-retour';
  GUIDES.push(
    { id: 'restaurer', theme: 'donnees', modules: [], titre: 'Restaurer une sauvegarde', resume: 'Remettre la base comme elle était : depuis un fichier de sauvegarde ou un point de restauration de l’appareil.', mots: 'restaurer restauration récupérer retrouver données perdues sauvegarde fichier importer revenir en arrière ancienne version point',
      etapes: [
        { titre: 'Choisir d’où repartir', texte: 'Une erreur récente : un point de restauration de cet appareil suffit. Un appareil perdu, cassé ou vidé : il faut un fichier de sauvegarde, ou le dossier partagé de l’équipe.' },
        { titre: 'Depuis un fichier', texte: 'Paramètres › Sauvegarde & Drive › « ⬆ Importer une sauvegarde », puis choisissez le fichier. Un résumé s’affiche avant de confirmer. Si le fichier est chiffré, son mot de passe est demandé.', module: 'params', sub: 'sauvegarde', cible: `[data-fichier-complet] || ${sauv}` },
        { titre: 'Ce qui est remplacé', texte: 'La base du fichier remplace celle de l’appareil : les saisies faites depuis cette sauvegarde n’y sont plus. L’état d’avant est gardé dans un point de restauration, pour revenir si vous vous êtes trompé de fichier.' },
        { titre: 'Depuis un point de restauration', texte: 'Paramètres › Sécurité des importations › « Points de restauration » : choisissez la date, puis « Restaurer ». Ces points sont sur cet appareil seulement.', module: 'params', sub: 'garde', cible: '[data-points-restauration] || [data-garde] || [data-params-rubrique="garde"] .params-retour' },
        { titre: 'Après la restauration', texte: 'La synchronisation est arrêtée ou en pause : vérifiez d’abord vos lots et vos volumes, puis reliez de nouveau le dossier de l’équipe. Prévenez les autres personnes avant.', module: 'params', sub: 'sauvegarde', cible: `[data-sync-section] || ${sauv}` },
      ] },
    { id: 'autre-appareil', theme: 'donnees', modules: [], titre: 'Reprendre mes données sur un autre appareil', resume: 'Nouveau téléphone, nouvel ordinateur, second poste : retrouver la même base.', mots: 'nouveau téléphone nouvel ordinateur tablette changer remplacer appareil autre second poste transférer retrouver mes données continuer portable',
      etapes: [
        { titre: 'Avant de quitter l’ancien appareil', texte: 'Vos données sont sur l’appareil, pas chez l’éditeur. Sur l’ancien : synchronisez, ou enregistrez une sauvegarde. Un appareil effacé trop tôt ne se rattrape pas.', module: 'params', sub: 'sauvegarde', cible: `[data-fichier-complet] || ${sauv}` },
        { titre: 'Ouvrir Œnotrack sur le nouvel appareil', texte: 'Ouvrez la même adresse dans le navigateur, puis installez l’application si vous le souhaitez. Elle montre un jeu d’exemple : c’est normal, vos données ne sont pas encore là.' },
        { titre: 'Avec un dossier partagé', texte: 'Paramètres › Sauvegarde & Drive : connectez le même service et choisissez le même dossier. Les données du dossier remplacent le jeu d’exemple, et les deux appareils restent ensuite à jour.', module: 'params', sub: 'sauvegarde', cible: `[data-sync-section] || ${sauv}` },
        { titre: 'Avec un fichier', texte: 'Envoyez-vous le fichier de sauvegarde, puis « ⬆ Importer une sauvegarde » sur le nouvel appareil. C’est une copie : les saisies faites ensuite sur l’un n’arrivent pas sur l’autre.', module: 'params', sub: 'sauvegarde', cible: `[data-fichier-complet] || ${sauv}` },
        { titre: 'Se connecter', texte: 'Les comptes et les mots de passe suivent la base. L’empreinte ou le visage s’enregistre de nouveau sur chaque appareil.', module: 'params', sub: 'utilisateurs', cible: util },
      ] },
    { id: 'equipe-personne', theme: 'equipe', modules: [], titre: 'Ajouter une personne à l’équipe', resume: 'Salarié, saisonnier, stagiaire : son compte, ses droits, et son départ.', mots: 'ajouter personne salarié saisonnier stagiaire employé opérateur compte utilisateur profil quai droits départ quitter désactiver équipe',
      etapes: [
        { titre: 'Seulement son nom', texte: 'Sans identifiants, une liste d’opérateurs suffit : Paramètres › Société & opérateurs. Son nom se choisit alors dans chaque saisie.', module: 'params', sub: 'entreprise', cible: '[data-params-item="entreprise"] || [data-params-rubrique="entreprise"] .params-retour' },
        { titre: 'Créer son compte', texte: 'Paramètres › Utilisateurs & droits › « ＋ Nouvel utilisateur » : identifiant, nom et profil. Un mot de passe provisoire s’affiche : donnez-le à la personne, elle le changera à sa première connexion.', module: 'params', sub: 'utilisateurs', cible: util },
        { titre: 'Choisir ce qu’elle peut faire', texte: 'Le profil règle ses droits module par module. Des profils prêts existent, dont « Quai » pour les pesées. Un profil se modifie ou se crée au même endroit.', module: 'params', sub: 'utilisateurs', cible: util },
        { titre: 'Quand elle quitte l’équipe', texte: 'Désactivez son compte au lieu de le supprimer : elle ne peut plus se connecter, et son nom reste lisible sur ses anciennes saisies.', module: 'params', sub: 'utilisateurs', cible: util },
      ] },
    { id: 'mot-de-passe-oublie', theme: 'equipe', modules: [], titre: 'Mot de passe oublié', resume: 'Un administrateur en donne un nouveau ; le code de secours sert si plus aucun administrateur ne peut entrer.', mots: 'mot de passe oublié perdu connexion impossible bloqué code de secours réinitialiser administrateur entrer',
      etapes: [
        { titre: 'Demander à un administrateur', texte: 'Paramètres › Utilisateurs & droits : sur la ligne de la personne, il réinitialise le mot de passe et lui transmet le provisoire.', module: 'params', sub: 'utilisateurs', cible: util },
        { titre: 'Entrer autrement', texte: 'Sur un appareil où l’empreinte, le visage ou le code PIN est enregistré, la connexion se fait sans mot de passe.' },
        { titre: 'L’administrateur a oublié le sien', texte: 'Sur l’écran de connexion, « Mot de passe oublié ? » demande le code de secours, montré une seule fois quand les identifiants ont été activés. Un nouveau code est alors créé : notez-le.' },
        { titre: 'Refaire le code de secours', texte: 'Tant qu’un administrateur peut entrer : Paramètres › Utilisateurs & droits › « Créer un nouveau code de secours… ». Gardez-le hors de l’appareil.', module: 'params', sub: 'utilisateurs', cible: util },
        { titre: 'Mot de passe d’un fichier ou de l’équipe', texte: 'Le mot de passe qui protège les sauvegardes et le dossier partagé n’est gardé nulle part : personne ne peut le retrouver à votre place.' },
      ] },
  );
}
