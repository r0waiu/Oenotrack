/* ============ DOCUMENTS RÉGLEMENTAIRES EXPÉRIMENTAUX : BANDEAU, FILIGRANE, RUBRIQUE DES PARAMÈTRES (0.52.0-alpha.1) ============
   Paramètres › Données & application › « 🧪 Documents expérimentaux » : activés ou désactivés par un administrateur ; l'approbation
   (dépôt réel accepté) est inscrite dans le code, version par version. Moteur : 16yb-docs-experimentaux.js. */
function DocExpBandeau({ id }) {
  if (!docExpEstExperimental(id)) return null;
  // 0.189.0-alpha.1 : registres toujours affichés — « à vérifier avant tout usage officiel »
  if ((docExpDef(id) || {}).toujours) return (<div className="mb-3" data-doc-experimental={id}><Notice tone="warn" title="🧪 Expérimental — à vérifier avant tout usage officiel">Ces registres sont calculés d’après vos saisies : contrôlez-les avant de les présenter. Les impressions et les fichiers portent la mention « EXPÉRIMENTAL ».</Notice></div>);
  return (<div className="mb-3" data-doc-experimental={id}><Notice tone="warn" title="🧪 Expérimental — à vérifier avant tout envoi">Ce document n’a pas encore été approuvé sur un dépôt réel : contrôlez chaque chiffre avant de le déposer. Les fichiers produits portent la mention « EXPÉRIMENTAL ».</Notice></div>);
}
function DocExpFiligrane({ id }) { return docExpEstExperimental(id) ? <div className="doc-exp-filigrane" aria-hidden="true" data-doc-exp-filigrane="">EXPÉRIMENTAL — à vérifier</div> : null; }
function DocsExperimentauxView() {
  const { db, act, uid, secu } = useApp(); const admin = !secu || estAdmin(db, uid);
  return (
    <div className="space-y-4" data-docs-experimentaux="">
      <Aide id="docs-experimentaux" resume="Documents réglementaires sensibles, désactivés tant qu’ils ne sont pas approuvés.">
        <span>Ces documents restent expérimentaux tant qu’un dépôt réel n’a pas été accepté par la douane ou par l’interprofession et que cette approbation n’a pas été inscrite dans une version d’Œnotrack. Un administrateur peut les activer pour les essayer : un bandeau les signale alors à l’écran, et les fichiers produits portent la mention « EXPÉRIMENTAL ».</span>
      </Aide>
      {admin ? null : <Notice tone="info" title="Réservé aux administrateurs">Seul un administrateur peut activer ou désactiver ces documents.</Notice>}
      {DOCS_EXPERIMENTAUX.map((d) => (<div key={d.id} className="card flex flex-wrap items-center gap-3 p-4" data-doc-exp={d.id}>
        <div className="min-w-0 flex-1"><div className="font-semibold">{d.label}</div><div className="text-sm text-ink2">{d.ou}</div></div>
        {d.approuve ? <Chip tone="ok">{`Approuvé le ${fmtDate(d.approuve.le)} (version ${d.approuve.version})`}</Chip>
          : d.toujours ? <><Chip tone="warn">🧪 Expérimental</Chip><span className="text-sm text-ink2">toujours affichés, avec leur mention</span></> : <><Chip tone="warn">🧪 Expérimental</Chip><Check checked={docExpActif(db, d.id)} disabled={!admin} onChange={(v) => act((x) => docExpSet(x, d.id, v, uid), v ? 'Document expérimental activé.' : 'Document expérimental désactivé.')} label="Activé" /></>}
      </div>))}
    </div>
  );
}
