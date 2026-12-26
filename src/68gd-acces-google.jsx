/* ============ ACCÈS RÉDUIT OU ÉTENDU À GOOGLE DRIVE, EXPLIQUÉ (0.203.0-alpha.1) ============
   Demande de l'exploitation : dire dans l'application pourquoi la connexion à Google Drive est réduite, quand et comment l'étendre.
   AccesGoogleEtapes : les écrans de Google un par un (l'avertissement « Google n'a pas validé cette appli » est attendu tant que Google
   n'a pas contrôlé Œnotrack pour cette autorisation) ; AccesGoogleAide : pourquoi, quand, comment, ce que cela change (repliée au départ). */
// adresse que Google affiche : celle du site ouvert (le site officiel, sauf autre hébergement)
const accesGoogleAdresse = () => { let h = ''; try { h = window.location.hostname || ''; } catch (e) { h = ''; } return h || 'oenotrack.pages.dev'; };
function AccesGoogleEtapes({ depuis }) {
  const adr = accesGoogleAdresse();
  return (
    <ol className="sauv-steps text-sm" data-acces-google-etapes="">
      {depuis === 'aide' ? <li>Touchez « Se connecter avec l’accès étendu… » (ou « Passer à l’accès étendu… » si le dossier est déjà relié).</li> : null}
      <li>Choisissez votre compte Google.</li>
      <li>Google peut afficher « Google n’a pas validé cette appli ». C’est normal pour l’instant : Google n’a pas encore contrôlé Œnotrack pour cette autorisation.</li>
      <li data-acces-google-adresse=""><span>{`Vérifiez l’adresse affichée par Google : elle doit être exactement « ${adr} ».`}</span> <span>Si c’en est une autre, n’allez pas plus loin : touchez « Revenir en lieu sûr ».</span></li>
      <li>Si l’adresse est la bonne, touchez « Paramètres avancés » s’il s’affiche, puis « Accéder à… (non sécurisée) ».</li>
      <li>Sur la page suivante, cochez l’accès à Google Drive s’il est à cocher, puis touchez « Continuer ».</li>
      <li>De retour dans Œnotrack, ouvrez « Mon Drive » ou « Partagés avec moi » et choisissez le dossier.</li>
    </ol>
  );
}
function AccesGoogleAide() {
  return (
    <Aide id="acces-google" replie className="mt-2" titre="ℹ Accès réduit ou étendu ?" resume="Pourquoi il est réduit au départ, quand et comment l’étendre.">
      <div className="space-y-2 text-sm" data-acces-google="">
        <p><b>Pourquoi il est réduit</b></p>
        <p>Par prudence, Œnotrack demande à Google la plus petite autorisation possible : il ne voit que les dossiers et fichiers qu’il a créés lui-même avec ce compte. Le reste de votre Drive lui reste invisible.</p>
        <p><b>Quand il suffit</b></p>
        <p>Vous utilisez un seul compte Google, sur un ou plusieurs appareils : créez le dossier depuis Œnotrack avec « ＋ Créer ici ».</p>
        <p data-acces-google-equipe="">À plusieurs, le plus simple est un compte Google de l’exploitation, commun à tous les appareils : l’accès réduit suffit alors, sans avertissement de Google. Dans Œnotrack, chacun garde son propre identifiant.</p>
        <p><b>Quand l’étendre</b></p>
        <ul className="list-disc pl-5"><li>Le dossier est partagé entre plusieurs comptes Google.</li><li>Le dossier a été créé directement dans Google Drive.</li><li>Le dossier que vous cherchez n’apparaît pas dans la liste.</li></ul>
        <p><b>Comment l’étendre</b></p>
        <AccesGoogleEtapes depuis="aide" />
        <p><b>Ce que cela change</b></p>
        <p>Avec l’accès étendu, l’autorisation porte sur tous les fichiers de ce Drive : Œnotrack pourrait les lire et les modifier, même s’il ne travaille que dans le dossier que vous choisissez. Rien n’est envoyé à l’éditeur d’Œnotrack.</p>
        <p>Vous pouvez revenir en arrière à tout moment : Paramètres › Sauvegarde & Drive › « Réduire l’accès… ».</p>
      </div>
    </Aide>
  );
}
