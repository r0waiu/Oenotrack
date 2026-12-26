/* ============ CHANGEMENTS DE SÉCURITÉ REÇUS EN ATTENTE (0.58.0-alpha.2, audit A2) ============
   Moteur : 32b-sync-securite.js (syncQuarantaine, syncQuarantaineAccepter, syncQuarantaineRefuser). Comptes, profils, sécurité,
   chiffrement, assistant IA commun, documents expérimentaux ou journal des accès changés par un autre appareil : un administrateur
   connecté ici les accepte (appliqués, tracés au journal des accès) ou les refuse (la version de cet appareil repart vers le dossier). */
function SyncQuarantaineBandeau() {
  const { db, act, uid, secu, confirm } = useApp(); const Q = syncQuarantaineDe(db); if (!Q.length) return null;
  const admin = !secu || estAdmin(db, uid);
  const accepter = async (q) => {
    if (!(await confirm({ title: 'Accepter ce changement reçu ?', body: `${syncSensibleNom(q.cle)} : ${syncQuarantaineResume(q).join(' · ')}. Le changement est appliqué sur cet appareil et noté au journal des accès.`, ok: 'Accepter', danger: q.cle === 'settings.chiffrement' || q.cle === 'settings.securite' }))) return;
    act((d) => syncQuarantaineAccepter(d, q.id, uid), 'Changement reçu accepté.');
  };
  const refuser = (q) => act((d) => syncQuarantaineRefuser(d, q.id, uid), 'Changement reçu refusé : la version de cet appareil sera renvoyée au dossier partagé.');
  return (
    <div data-sync-quarantaine="">
      <Notice tone="warn" title={`Changements de sécurité reçus en attente (${Q.length})`}>
        {secu ? <p className="text-sm">Un autre appareil (ou un fichier déposé dans le dossier partagé) a modifié des réglages de sécurité. Ils ne sont pas appliqués ici tant qu’un administrateur ne les a pas acceptés ; le reste des données se synchronise normalement.</p>
          : Q.every((q) => ['ecrituresChaine', 'settings.qr'].includes(q.cle)) ? null : <p className="text-sm" data-sync-quarantaine-sans-identifiants="">Un autre appareil (ou un fichier déposé dans le dossier partagé) veut activer les identifiants ou changer le chiffrement de l’équipe. Rien n’est appliqué ici sans votre accord : acceptez seulement si vous savez qui l’a fait. Le reste des données se synchronise normalement.</p>}
        {Q.some((q) => q.cle === 'ecrituresChaine') ? <p className="mt-1 text-sm" data-sync-quarantaine-ecritures="">Une suite d’écritures reçue remplacerait un mois validé ici. Tant que rien n’est décidé, celle de cet appareil reste retenue ; la suite écartée est toujours gardée, et ses écritures sont à inscrire de nouveau.</p> : null}{/* 0.199.0-alpha.1 (audit S-07) */}
        {Q.some((q) => q.cle === 'settings.qr') ? <p className="mt-1 text-sm" data-sync-quarantaine-qr="">L’adresse écrite dans les QR codes des étiquettes a été changée ailleurs. Acceptez seulement si vous reconnaissez la nouvelle adresse : une étiquette collée reste des années.</p> : null}{/* 0.203.0-alpha.1 */}
        {admin ? <ul className="mt-2 space-y-2">{Q.map((q) => (
          <li key={q.id} className="flex flex-wrap items-center gap-2" data-sync-quarantaine-item={q.cle}>
            <b>{syncSensibleNom(q.cle)}</b>{syncQuarantaineResume(q).map((t, i) => <span key={i} className="text-sm">{t}</span>)}
            {q.source ? <span className="text-xs text-ink2" translate="no">{q.source}</span> : null}{q.le ? <span className="text-xs text-ink2">{fmtQuand(q.le)}</span> : null}
            <span className="ml-auto flex gap-1"><Btn size="sm" kind="primary" onClick={() => accepter(q)} data-sync-quarantaine-accepter="">Accepter</Btn><Btn size="sm" onClick={() => refuser(q)} data-sync-quarantaine-refuser="">Refuser</Btn></span>
          </li>))}</ul>
          : <p className="mt-2 text-sm" data-sync-quarantaine-attente="">Un administrateur doit se connecter sur cet appareil pour les accepter ou les refuser.</p>}
      </Notice>
    </div>
  );
}
// pastille de l'en-tête : visible des administrateurs tant qu'un changement attend leur décision
// 0.168.0-alpha.2 : au téléphone et à la tablette, elle est rangée derrière « ⋯ » (elle élargissait la page) et son nombre est écrit sur ce bouton
const syncQuarantaineNb = (db, uid, secu) => (secu && !estAdmin(db, uid) ? 0 : syncQuarantaineDe(db).length);
function SyncQuarantaineChip({ onOuvert }) {
  const { db, uid, secu, setTab } = useApp(); const n = syncQuarantaineNb(db, uid, secu);
  if (!n) return null;
  return <button type="button" className="chip chip-warn" style={{ cursor: 'pointer' }} data-sync-quarantaine-chip="" onClick={() => { if (onOuvert) onOuvert(); setTab('params', 'sauvegarde'); }} title="Changements de sécurité reçus par synchronisation, en attente de votre décision (Paramètres › Sauvegarde & Drive)">{`🛡 ${n} changement(s) de sécurité à décider`}</button>;
}
