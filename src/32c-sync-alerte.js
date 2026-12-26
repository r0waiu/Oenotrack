/* ============ SYNCHRONISATION BLOQUÉE RENDUE VISIBLE (0.74.0-alpha.2) ============
   Constat de l'exploitation : opérations saisies sur l'ordinateur, absentes du téléphone Android malgré la synchronisation Google Drive.
   Cause : Google n'autorise Œnotrack que pour une heure ; ensuite plus rien n'est envoyé ni reçu tant qu'on ne s'est pas reconnecté
   (depuis 0.69.0-alpha.1, aucune fenêtre de Google ne s'ouvre d'elle-même), et le seul signal — la pastille « ↻ Reconnecter » — était
   rangé derrière « ⋯ » au téléphone et à la tablette : l'appareil montrait ses anciennes données sans le dire.
   Choix validés : bandeau visible sur tous les écrans (« Bandeau visible partout »), proposition de reconnexion à l'ouverture, avant toute
   saisie (« Proposer avant toute saisie »), date de la dernière synchronisation réussie dans le bandeau et Sauvegarde & Drive.
   - syncBloqueeInfo(o) : { titre, envoi, recu, aJour, bouton } quand la connexion au dossier partagé est à renouveler, sinon null ;
   - syncOuvertureAProposer(o) : vrai une fois par session, à l'ouverture, hors écran verrouillé ou page de présentation ;
   - syncQuand(iso) : « 04/12/2026 14:32 » (date et heure locales, sans mot à traduire).
   Rien n'est gardé dans la base : seule la clé de session SYNC_OUVERTURE_CLE (« déjà proposé pendant cette session »). */
const SYNC_OUVERTURE_CLE = 'oenotrack-cloud-ouverture';
function syncQuand(iso) {
  if (!iso) return ''; const d = new Date(iso); if (isNaN(d.getTime())) return '';
  const z = (n) => String(n).padStart(2, '0');
  return `${z(d.getDate())}/${z(d.getMonth() + 1)}/${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`;
}
// o : { lie, suspendu, statut, aEnvoyer, derniereSync, nom, local } — local : dossier de l'ordinateur ou dossier réseau (accès à autoriser
// de nouveau après un rechargement, par un clic : le navigateur l'exige), sinon service en ligne (connexion à renouveler)
// 0.203.0-alpha.1 (audit L2-03) — panne qui dure : o.echec = { depuis (ISO du premier échec depuis la dernière réussite), motif, message },
// o.maintenant (ms). Service plein : dit tout de suite ; autre panne (réseau, erreur, mot de passe) : après SYNC_PANNE_MS, s'il y a des
// saisies à envoyer. → mêmes champs, plus panne (motif) et texte.
const SYNC_PANNE_MS = 60 * 60000;
function syncPanneInfo(o) {
  const x = o && o.echec; if (!x || !x.motif || !o.lie || o.suspendu || !o.aEnvoyer) return null; const plein = x.motif === 'plein'; const t = Date.parse(x.depuis || ''); const age = (Number(o.maintenant) || Date.now()) - t;
  if (!plein && !(age >= SYNC_PANNE_MS)) return null; const nom = String(o.nom || 'Drive'); const local = !!o.local;
  const texte = plein ? (local ? 'Il n’y a plus de place sur le disque ou le dossier partagé : faites de la place, puis réessayez.' : `Il n’y a plus de place dans votre espace ${nom} : faites de la place, videz sa corbeille, puis réessayez.`)
    : x.motif === 'reseau' ? 'Pas de réseau, ou le service ne répond pas.' : String(x.message || 'Le dernier envoi a échoué.');
  return { titre: plein ? (local ? `${nom} : plus de place` : `Votre ${nom} est plein`) : `${nom} : synchronisation arrêtée depuis le ${syncQuand(x.depuis)}`, nom, local, envoi: true, recu: !plein, panne: x.motif, texte,
    aJour: o.derniereSync && syncQuand(o.derniereSync) ? `Dernière synchronisation réussie le ${syncQuand(o.derniereSync)}` : 'Cet appareil n’a encore jamais été synchronisé.', bouton: 'Réessayer', ouverture: '' };
}
function syncBloqueeInfo(o) {
  if (!o || !o.lie || o.suspendu) return null; if (o.statut !== 'reconnecter') return syncPanneInfo(o);
  const nom = String(o.nom || 'Drive'); const envoi = !!o.aEnvoyer; const local = !!o.local;
  return {
    titre: local ? `${nom} : accès à autoriser de nouveau` : `${nom} : connexion à renouveler`, nom, local,
    envoi, // saisies de cet appareil pas encore envoyées
    recu: true, // les saisies des autres appareils n'arrivent pas tant que la connexion n'est pas renouvelée
    aJour: o.derniereSync && syncQuand(o.derniereSync) ? `Données à jour au ${syncQuand(o.derniereSync)}` : 'Cet appareil n’a encore jamais été synchronisé.',
    bouton: local ? 'Autoriser l’accès au dossier' : `Se reconnecter à ${nom}`,
    // paragraphe de la fenêtre d'ouverture
    ouverture: local
      ? (envoi ? `L’accès à « ${nom} » doit être autorisé de nouveau : les saisies faites sur les autres postes ne sont pas encore arrivées ici, et celles de cet appareil ne sont pas encore parties.` : `L’accès à « ${nom} » doit être autorisé de nouveau : les saisies faites sur les autres postes ne sont pas encore arrivées ici.`)
      : (envoi ? `La connexion à ${nom} a expiré : les saisies faites sur vos autres appareils ne sont pas encore arrivées ici, et celles de cet appareil ne sont pas encore parties.` : `La connexion à ${nom} a expiré : les saisies faites sur vos autres appareils ne sont pas encore arrivées ici.`),
  };
}
// o : { info (syncBloqueeInfo), dejaPropose, verrouille, accueil, connexion }
function syncOuvertureAProposer(o) {
  return !!(o && o.info && !o.info.panne && !o.dejaPropose && !o.verrouille && !o.accueil && !o.connexion);
}

/* 0.74.0-alpha.3 — reconnexion Google au premier clic (choix validé « Au premier clic », sans serveur : une autorisation permanente
   demanderait le « client secret » de Google, qu'une page web ne peut pas garder, ou un relais commun à tous les utilisateurs).
   Quand le jeton d'une heure a expiré (ou expire dans les 2 minutes), le premier clic dans Œnotrack ouvre la fenêtre de Google, qui se
   referme seule si la personne est connectée à Google. Jamais dans un champ de saisie, sur l'écran de connexion ou de verrouillage, ni
   sur les boutons qui ont leur propre reconnexion (CLOUD_CLIC_EXCLUS, 68g) ; au plus une fois par heure (fenêtre fermée ou refusée : le
   bandeau reste en secours) ; plus besoin d'avoir des saisies à envoyer (rien n'était reçu non plus).
   o : { fournisseur, lie, suspendu, permis (clic accepté), exp (fin du jeton, ms), maintenant, dernier (dernière fenêtre, ms), minMs } */
const SYNC_RENOUV_AVANCE_MS = 120000;
// 0.95.0-alpha.1 : o.durable (jeton de renouvellement gardé, relais du site) → jamais de fenêtre : le jeton se renouvelle seul
function syncRenouvClicAOuvrir(o) {
  if (!o || o.fournisseur !== 'google' || !o.lie || o.suspendu || !o.permis || o.durable) return false;
  const t = Number(o.maintenant) || 0;
  if (o.exp && Number(o.exp) > t + SYNC_RENOUV_AVANCE_MS) return false;
  if (o.dernier && t - Number(o.dernier) < (Number(o.minMs) || 0)) return false;
  return true;
}

// 0.82.0-alpha.1 : Sauvegarde & Drive — une seule section « Synchronisation entre appareils » ; la synchronisation par fichier (mode de
// secours) reste repliée, sauf quand elle est déjà utilisée sur cet appareil (mode autre que « aucun ») ou quand la connexion directe est
// impossible (page intégrée à claude.ai)
const syncFichierOuvert = (mode, integre) => !!integre || !!(mode && mode !== 'aucun');

// 0.92.0-alpha.1 (audit S-M4, choix validé « proposé fortement + bandeau ») : dossier de synchronisation en clair — la base y est lisible
// (empreintes des mots de passe, journal des accès) par le service en ligne et par toute personne qui accède au dossier. Rien n'est
// imposé : le chiffrement de l'équipe est proposé avant la première liaison d'un dossier neuf, rappelé sur tous les écrans (« Plus tard »
// le masque CLOUD_CLAIR_RAPPEL_JOURS jours sur cet appareil) et toujours dit dans Sauvegarde & Drive.
const CLOUD_CLAIR_CLE = 'oenotrack-cloud-clair'; const CLOUD_CLAIR_RAPPEL_JOURS = 30;
// o = { lie, chiffre, local, reseau, nom, dossier, autorise, vuLe, aujourdhui } → null (pas de dossier, ou chiffré) ou
// { titre, texte, bouton, bandeau (à montrer sur tous les écrans), autorise, local }
function cloudClairInfo(o) {
  const x = o || {}; if (!x.lie || x.chiffre) return null;
  const t = x.aujourdhui || todayISO(); const vu = isoOK(x.vuLe) ? x.vuLe : ''; const repousse = !!vu && vu <= t && daysBetween(vu, t) < CLOUD_CLAIR_RAPPEL_JOURS;
  return { local: !!x.local, autorise: !!x.autorise,
    titre: x.dossier ? `Dossier « ${x.dossier} » en clair` : 'Dossier de synchronisation en clair',
    texte: x.local ? (x.reseau ? 'La base enregistrée dans le dossier réseau n’est pas chiffrée : toute personne qui ouvre ce dossier peut la lire, avec les empreintes des mots de passe et le journal des accès.' : 'La base enregistrée dans ce dossier n’est pas chiffrée : toute personne qui ouvre ce dossier peut la lire, avec les empreintes des mots de passe et le journal des accès.')
      : `La base enregistrée sur ${x.nom || 'votre Drive'} n’est pas chiffrée : le service et toute personne qui accède au dossier partagé peuvent la lire, avec les empreintes des mots de passe et le journal des accès.`,
    conseil: 'Avec le chiffrement de l’équipe, le dossier ne contient plus que des fichiers illisibles sans le mot de passe commun.',
    bouton: '🔒 Chiffrer le dossier…', bandeau: !!x.autorise && !repousse };
}

/* ---------- 0.103.0-alpha.2 : dossier remplacé depuis un autre appareil, jeu d'exemple — jamais réunis d'office ----------
   Constat de l'exploitation (12/12/2026) : un téléphone resté sur d'anciennes données, relié à un dossier dont le contenu avait été
   remplacé depuis l'ordinateur (remise à zéro, puis nouvelles données), a réuni sans rien demander ses anciennes données avec les
   nouvelles. Avant de réunir, la synchronisation regarde donc :
   - « exemple » : cet appareil porte le jeu d'exemple (meta.exemple), le dossier non, et l'appareil a déjà été synchronisé (syncId) ;
   - « remplace » : aucune version commune (base absente), appareil déjà synchronisé, et la base du dossier vient d'une souche
     (baseSouche : remise à zéro ou import) que cet appareil n'a pas et qui n'est pas plus ancienne que la sienne.
   Dans ces deux cas rien n'est reçu ni envoyé : la synchronisation attend le choix de la personne (reprendre les données du dossier, ou
   réunir exprès). o : { L, R, base, syncId, reunir, adopter } → null | { motif, le?, nature? }
   0.126.0-alpha.2 (constat de l'exploitation : « la base d'essai en fusion » après avoir relié un dossier) — le jeu d'exemple ne se réunit
   jamais et ne va jamais dans un dossier :
   - « exempleDossier » : le dossier porte le jeu d'exemple et pas cet appareil — à tout moment, même sans syncId, même sur un choix
     exprès, même avec une version commune (seul « Remplacer le contenu du dossier… » ou un autre dossier en sort) ;
   - « exemple » : aussi quand la personne a choisi « réunir » ;
   - « exempleSeul » (posé par cloudSynchroniser) : cet appareil porte le jeu d'exemple et le dossier est vide ou porte lui aussi le
     jeu d'exemple — rien n'est envoyé. */
// 0.126.0-alpha.2 : le dossier porte le jeu d'exemple (meta.exemple, même retouché) et pas cet appareil → jamais reçu ni réuni
const syncExempleDossier = (L, R) => !!(R && R.meta && R.meta.exemple) && !(L && L.meta && L.meta.exemple);
function syncRemplacementInfo(o) {
  if (!o || !o.L || !o.R) return null;
  const exL = !!(o.L.meta && o.L.meta.exemple); const exR = !!(o.R.meta && o.R.meta.exemple);
  // 0.126.0-alpha.2 (choix validé « jamais réunir ») : le jeu d'exemple ne se réunit jamais avec de vraies données, même au premier
  // contact, même sur un choix exprès « réunir » ou « utiliser seulement les données du dossier », même avec une version commune
  if (syncExempleDossier(o.L, o.R)) return { motif: 'exempleDossier' };
  if (exL && !exR && o.syncId && !o.adopter) return { motif: 'exemple' };
  if (o.reunir || o.adopter || !o.syncId) return null;
  if (o.base) return null;
  const sL = baseSouche(o.L); const sR = baseSouche(o.R);
  // 0.124.0-alpha.1 (choix validé) : aussi quand la souche du dossier est plus ancienne que celle de cet appareil (avant : réunion d'office)
  if (sR && (!sL || sR.id !== sL.id)) return { motif: 'remplace', le: sR.le, nature: sR.motif || '', ...(sL && String(sR.le) < String(sL.le) ? { ancienne: true, leAppareil: sL.le } : {}) };
  return null;
}
// phrases de la mise en attente (Sauvegarde & Drive et bandeau de tous les écrans)
function syncRemplacementTexte(a, nomDossier) {
  if (!a) return null; const j = /^\d{4}-\d\d-\d\d/.test(String(a.le || '')) ? String(a.le).slice(0, 10) : ''; const quand = j ? j.split('-').reverse().join('/') : '';
  // 0.126.0-alpha.2 : le dossier contient le jeu d'exemple (jamais réuni) ; cet appareil contient le jeu d'exemple (jamais envoyé)
  if (a.motif === 'exempleDossier') return { titre: 'Le dossier contient le jeu d’exemple', texte: `Le dossier « ${nomDossier || ''} » contient le jeu d’exemple d’Œnotrack (des données fictives), pas vos données : rien n’a été reçu ni envoyé. Remplacez le contenu du dossier par les données de cet appareil, ou choisissez un autre dossier.` };
  if (a.motif === 'exempleSeul') return { titre: 'Le jeu d’exemple n’est pas envoyé dans le dossier', texte: `Cet appareil contient le jeu d’exemple d’Œnotrack (des données fictives) : il n’est jamais enregistré dans le dossier « ${nomDossier || ''} ». Réinitialisez à vide ou importez vos données, puis reliez le dossier de nouveau.` };
  if (a.motif === 'exemple') return { titre: 'Cet appareil contient le jeu d’exemple', texte: `Le dossier « ${nomDossier || ''} » contient vos données : rien n’a été réuni. Reprenez les données du dossier pour remplacer le jeu d’exemple de cet appareil.` };
  // 0.203.0-alpha.1 (audit L1-01) : appareil déjà réglé, sans donnée de cave
  if (a.motif === 'regle') return { titre: 'Cet appareil a déjà des réglages', texte: `Le dossier « ${nomDossier || ''} » contient une base, et cet appareil a déjà des réglages : rien n’a été reçu ni envoyé. Reprenez les données du dossier (les réglages de cet appareil sont remplacés), ou réunissez les deux.`, quoi: (Array.isArray(a.quoi) ? a.quoi : []).map((x) => String(x)) };
  const nom = nomDossier || ''; const reste = 'Cet appareil garde les données d’avant : rien n’a été réuni.';
  // 0.124.0-alpha.1 : souche du dossier plus ancienne que celle de cet appareil ; contenu remplacé exprès depuis un autre appareil
  if (a.ancienne) {
    const jL = /^\d{4}-\d\d-\d\d/.test(String(a.leAppareil || '')) ? String(a.leAppareil).slice(0, 10).split('-').reverse().join('/') : '';
    return { titre: 'Le dossier contient une base plus ancienne que celle de cet appareil', texte: quand && jL ? `La base du dossier « ${nom} » vient d’un remplacement du ${quand}, plus ancien que celui de cet appareil (${jL}). Cet appareil garde ses données : rien n’a été réuni.` : `La base du dossier « ${nom} » vient d’un remplacement plus ancien que celui de cet appareil. Cet appareil garde ses données : rien n’a été réuni.` };
  }
  if (a.nature === 'dossier') {
    const par = String(a.par || '');
    const texte = par ? (quand ? `Le contenu du dossier « ${nom} » a été remplacé par les données de l’appareil « ${par} » le ${quand}. ${reste}` : `Le contenu du dossier « ${nom} » a été remplacé par les données de l’appareil « ${par} ». ${reste}`)
      : (quand ? `Le contenu du dossier « ${nom} » a été remplacé par les données d’un autre appareil le ${quand}. ${reste}` : `Le contenu du dossier « ${nom} » a été remplacé par les données d’un autre appareil. ${reste}`);
    return { titre: 'Le contenu du dossier a été remplacé depuis un autre appareil', texte };
  }
  // 0.184.0-alpha.1 : « Ces données sont les miennes » — sur cet appareil (miennesIci), ou depuis un autre (miennes)
  if (a.nature === 'miennesIci') return { titre: 'Le dossier contient d’autres données que cet appareil', texte: `Les données de cet appareil sont maintenant les vôtres, et le dossier « ${nom} » en contient d’autres : rien n’a été réuni.` };
  if (a.nature === 'miennes') return { titre: 'Le contenu du dossier a été remplacé depuis un autre appareil', texte: `La base du dossier « ${nom} » a été saisie par-dessus le jeu d’exemple, sur un autre appareil. ${reste}` };
  const texte = a.nature === 'vide'
    ? (quand ? `La base du dossier « ${nom} » a été remise à zéro le ${quand} puis remplie de nouveau. ${reste}` : `La base du dossier « ${nom} » a été remise à zéro puis remplie de nouveau. ${reste}`)
    : (quand ? `La base du dossier « ${nom} » a été remplacée par une sauvegarde importée le ${quand}. ${reste}` : `La base du dossier « ${nom} » a été remplacée par une sauvegarde importée. ${reste}`);
  return { titre: 'Le contenu du dossier a été remplacé depuis un autre appareil', texte };
}
// 0.124.0-alpha.1 (choix validé « administrateur seulement ») : qui peut remplacer le contenu du dossier par les données de cet appareil ?
// Sans identifiants : la personne de l'appareil ; avec : un administrateur ; jamais avec le jeu d'exemple sur l'appareil.
function syncRemplacerPermis(db, uid) { if (!db || (db.meta && db.meta.exemple)) return false; return !securiteActive(db) || estAdmin(db, uid); }
// la confirmation exige de taper le nom du dossier (espaces de début et de fin, casse ignorés)
const syncNomConfirme = (tape, nom) => !!String(nom || '').trim() && String(tape || '').trim().toLocaleLowerCase('fr') === String(nom || '').trim().toLocaleLowerCase('fr');
