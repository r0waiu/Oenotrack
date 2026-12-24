/* ============ MODE AUDIT › PARTAGE AVEC L'AUDITEUR — interface (0.84.0-alpha.1) ============
   Moteur : 27b-audit-partage.js ; Google Drive / OneDrive : 34c-audit-partage-cloud.js. Chapitre « 🔗 Partage avec l'auditeur » du mode
   audit : demandes de l'auditeur, pièces communiquées (envoyer, remplacer, retirer), accès — dossier en ligne partagé avec son e-mail
   (pages chiffrées, code d'accès montré une fois) ou pages téléchargées, compte auditeur sur place —, fin du partage. EspaceAuditeur : ce que
   voit le compte auditeur sur place (pièces communiquées, en lecture). La clé tirée du code d'accès reste dans le coffre de l'appareil
   (secret « auditCles ») ; sur un autre appareil, le code est redemandé avant d'envoyer. */
let _auditClesMemoire = {}; // sans coffre (page en http) : clés gardées le temps de la session
function auditCleLocale(a) {
  const p = a && a.partage; if (!p || !p.code) return null;
  const T = (typeof coffrePret === 'function' && coffrePret() ? coffreSecret('auditCles') : null) || _auditClesMemoire; const x = T && T[a.id];
  return x && x.cleId === p.code.cleId && x.brut ? auditDeB64(x.brut) : null;
}
function auditCleGarder(auditId, cleId, brut) {
  const x = { cleId, brut: auditB64(brut) };
  if (typeof coffrePret === 'function' && coffrePret()) { const T = { ...(coffreSecret('auditCles') || {}) }; T[auditId] = x; coffreSecretEcrire('auditCles', T); } else _auditClesMemoire = { ..._auditClesMemoire, [auditId]: x };
}
const AUDIT_DEMANDE_TONS = { ouverte: 'warn', repondue: 'ok', sansobjet: '' };
const auditCanalTexte = (c) => (c === 'lien' ? 'en ligne' : c === 'paquet' ? 'fichier téléchargé' : 'sur place');
// pièce rendue (dossier PDF) : en-tête de l'exploitation, puis la pièce telle qu'imprimée dans le dossier d'audit
// 0.129.0-alpha.1 : rapport de traçabilité préparé pour l'audit — recalculé depuis son point de départ et ses blocs
function AuditRapportRendu({ piece, a }) {
  const { db, R } = useApp(); const r = auditRapportDe(a, piece.id); const rap = useMemo(() => (r ? rtConstruire(db, R, r.depart, r.modele, rtOptsInterface(db, R)) : null), [db, R, r]);
  if (!rap || !rap.ok) return <><ReportHead title={piece.titre} sub={`Audit — ${a.nom}`} /><p className="muted">{rap && rap.msg ? rap.msg : 'Rapport introuvable.'}</p></>;
  return <div data-audit-rapport={piece.id}><RapportTraceRendu rap={rap} sous={`Audit — ${a.nom}`} /></div>;
}
// 0.190.0-alpha.1 : dossier entier d'un contrôle ou d'un partenaire, en une page chiffrée
function AuditDossierRendu({ a, regs }) { const { db, R } = useApp(); const D = ctrlDossier(db, R, { public: a.public, debut: a.debut, fin: a.fin, cible: (a.cible || {}).id || '' }, regs); return D ? <CtrlDossierPapier D={D} a={a} regs={regs} sign={false} demandeur={[a.auditeur, a.organisme].filter(Boolean).join(' · ')} /> : null; }
function AuditPieceRendu({ piece, a, m, regs }) {
  if (piece.type === 'dossier') return <AuditDossierRendu a={a} regs={regs} />;
  if (piece.type === 'rapport') return <AuditRapportRendu piece={piece} a={a} />; // 0.129.0-alpha.1
  if (piece.type === 'fiche') return <FicheRelueRendu id={piece.id} />; // 0.172.0-alpha.1
  if (piece.type === 'lot') { const S = Object.fromEntries(RPT_SECTIONS.map((s) => [s.id, true])); return <><ReportHead title={piece.titre} sub={`Audit — ${a.nom}`} /><RptLot id={piece.id} S={S} /></>; }
  return <>{regExperimental(piece.id) ? <DocExpFiligrane id={REG_EXP_ID} /> : null}<ReportHead title={piece.titre} sub={`Audit — ${a.nom} · période du ${fmtDate(a.debut)} au ${fmtDate(a.fin)}`} /><AuditPiece piece={piece.id} a={a} m={m} regs={regs} imprime /></>;
}
// pièce → { octets, mime, nom } : document joint tel quel, sinon PDF fabriqué depuis le rendu caché
function useAuditPieceOctets({ a, m, regs }) {
  const { db, toast } = useApp(); const [rendu, setRendu] = useState(null); const ref = useRef(null); const attente = useRef(null);
  useEffect(() => {
    if (!rendu || !ref.current) return;
    (async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const bytes = await pdfOctets({ units: [{ el: ref.current, orientation: rendu.type === 'rapport' ? 'paysage' : rendu.type === 'dossier' && !a.cible ? 'paysage' : rendu.type === 'fiche' && !ref.current.querySelector('.fiche.portrait') ? 'paysage' : 'portrait', fit: 'width' }], root: ref.current, title: rendu.titre, author: (db.entreprise || {}).nom, toast });
      const res = attente.current; attente.current = null; setRendu(null); if (res) res(bytes ? { octets: new Uint8Array(bytes), mime: 'application/pdf', nom: `${nomFichierPropre(rendu.titre)}.pdf` } : null);
    })();
  }, [rendu]);
  const octets = async (piece) => {
    if (piece.type === 'doc') { const d = (db.docs || []).find((x) => x.id === piece.id); const b = d ? await docGet(d.id) : null; if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); return { octets: u, mime: auditMimeReel(u), nom: docNomFichier(d) }; } // 0.92.0-alpha.1 (audit S-m5) : type d'après les octets
    return new Promise((res) => { attente.current = res; setRendu(piece); });
  };
  const cache = rendu ? <div className="hidden" aria-hidden="true"><div ref={ref} className="report"><AuditPieceRendu piece={rendu} a={a} m={m} regs={regs} /></div></div> : null;
  return { octets, cache };
}
// fiche du code d'accès (montré une fois)
function AuditCodeSheet({ code, lien, onClose }) {
  const { toast } = useApp(); const copier = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copié.'); } catch (e) { toast('Copie impossible : sélectionnez le texte puis copiez-le.', 'bad'); } };
  return (
    <Sheet title="Code d’accès de l’auditeur" sub="Montré une seule fois : notez-le ou communiquez-le maintenant." onClose={onClose} footer={<Btn kind="primary" onClick={onClose} data-audit-code-ok="">J’ai communiqué le code</Btn>}>
      <div className="space-y-3" data-audit-code="">
        <div className="text-center text-2xl font-semibold tracking-widest num" translate="no" data-audit-code-valeur="">{code}</div>
        <Notice tone="warn" title="Jamais dans le même message que le lien">Dictez ce code à l’auditeur par téléphone ou envoyez-le par SMS. Avec le lien seul, les documents restent illisibles.</Notice>
        <div className="flex flex-wrap gap-2"><Btn size="sm" onClick={() => copier(code)} data-audit-code-copier="">⧉ Copier le code</Btn>{lien ? <Btn size="sm" onClick={() => copier(lien)} data-audit-lien-copier="">⧉ Copier le lien du dossier</Btn> : null}</div>
        <p className="help">Œnotrack ne garde pas ce code, seulement de quoi le vérifier : sur un autre appareil, il vous sera redemandé pour envoyer une pièce.</p>
      </div>
    </Sheet>
  );
}
// choix d'une pièce à communiquer
function AuditEnvoiSheet({ a, m, demandeId0, onEnvoyer, onClose }) {
  const { db, R, openRapportTrace } = useApp(); const suppr = useSupprimer(); const lect = useLectureSeule('trace'); const [q, setQ] = useState(''); const [choix, setChoix] = useState(null); const [dem, setDem] = useState(demandeId0 || '');
  const L = useMemo(() => { const M = fichesModeles(db); return auditPiecesDisponibles(db, a, m, R).map((p) => (p.type === 'fiche' ? { ...p, sub: [ficheTitre(M, p.modele), fmtDate(p.date)].filter(Boolean).join(' · ') } : p)); }, [db, R, a, m]);
  const vus = L.filter((p) => !q.trim() || norm(`${p.titre} ${p.sub || ''} ${p.cat || ''}`).includes(norm(q)));
  const G = [['piece', 'Pièces du dossier d’audit'], ['rapport', 'Rapports de traçabilité préparés'], ['fiche', 'Fiches d’enregistrement imprimées (période de l’audit)'], ['doc', 'Documents joints (certificats, FT, FDS, bulletins…)'], ['lot', 'Rapports de traçabilité d’un lot']];
  return (
    <Sheet wide title="Communiquer une pièce à l’auditeur" onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" disabled={!choix} onClick={() => onEnvoyer({ piece: choix, demandeId: dem || '' })} data-audit-envoi-ok="">Communiquer</Btn></>}>
      <div className="space-y-3" data-audit-envoi="">
        {(a.demandes || []).length ? <Field label="Répond à la demande"><SI plain value={dem} onChange={setDem} options={[{ value: '', label: '— aucune —' }, ...a.demandes.map((d) => ({ value: d.id, label: d.texte }))]} aria-label="Demande de l’auditeur" /></Field> : null}
        <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une pièce, un document, un lot…" aria-label="Rechercher une pièce" data-audit-envoi-recherche="" />
        {G.map(([g, gl]) => { const X = vus.filter((p) => p.groupe === g); return X.length ? <div key={g}><div className="lbl mb-1">{gl}</div><div className="card max-h-60 overflow-y-auto p-2">{X.map((p) => (
          <label key={`${p.type}:${p.id}`} className="flex cursor-pointer items-center gap-2 py-1"><input type="radio" name="audit-piece" checked={!!choix && choix.type === p.type && choix.id === p.id} onChange={() => setChoix({ type: p.type, id: p.id })} data-audit-piece={`${p.type}:${p.id}`} /><span translate={p.type === 'piece' ? undefined : 'no'}>{p.titre}</span>{p.sub ? <span className="text-xs text-ink2" translate="no">{p.sub}</span> : null}{p.type === 'rapport' && !lect ? <button type="button" className="ml-auto text-xs text-bad underline" onClick={(e) => { e.preventDefault(); suppr(`Retirer le rapport « ${p.titre} » de l’audit ?`, (d) => auditRapportRetirer(d, a.id, p.id), 'Rapport retiré de l’audit.', { corps: 'Le rapport préparé est retiré des pièces de cet audit. Rien d’autre ne change.', ok: 'Retirer' }).then((r) => { if (r && r.ok && choix && choix.id === p.id) setChoix(null); }); }} data-audit-rapport-retirer={p.id}>Retirer</button> : null}</label>))}</div></div> : null; })}
        {!lect ? <div><Btn size="sm" onClick={() => openRapportTrace({ auditId: a.id })} data-audit-rapport-preparer="">＋ Préparer un rapport de traçabilité…</Btn></div> : null}
        {!vus.length ? <p className="help">Aucune pièce ne correspond.</p> : null}
      </div>
    </Sheet>
  );
}
// ouverture de l'accès en ligne (ou par fichiers)
function AuditPartageOuvrirSheet({ a, onClose, onOuvert }) {
  const { db, cloud, act, toast, uid } = useApp(); const fid = cloud && cloud.lie && cloud.etat && auditCloudPossible(cloud.etat.fournisseur) ? cloud.etat.fournisseur : '';
  const [f, set] = useDraft({ emails: '', expireLe: addDays(a.date || todayISO(), 14), mode: fid ? 'lien' : 'paquet' }); const [busy, setBusy] = useState(false); const actF = useActFiche();
  const ouvrir = async () => {
    if (busy) return; const emails = auditEmailsNorm(f.emails); if (!emails) { actF(() => fail('Adresse e-mail de l’auditeur invalide.', { champ: 'emails' })); return; }
    if (f.mode === 'lien' && !emails.length) { actF(() => fail('Saisissez l’adresse e-mail de l’auditeur (son compte Google ou Microsoft).', { champ: 'emails' })); return; }
    setBusy(true); let dossier = null; let garde = false;
    try {
      const c = await auditCodePreparer(); const permissions = [];
      if (f.mode === 'lien') {
        dossier = await logoOccupation(() => auditCloudCreerDossier(fid, auditDossierNom(a)));
        const T = auditPageTextes(LANGUE); await auditCloudEnvoyer(fid, dossier, '00 - LISEZ-MOI.txt', new Blob([T.lisez], { type: 'text/plain' }));
        for (const e of emails) permissions.push({ email: e, id: await auditCloudPartager(fid, dossier, e, `${(db.entreprise || {}).nom || 'Œnotrack'} — ${a.nom}`) });
      }
      const r = act((d) => auditPartageOuvrir(d, a.id, { fournisseur: f.mode === 'lien' ? fid : 'paquet', dossier, emails, permissions, code: c.info, expireLe: f.expireLe || '', aujourdhui: todayISO() }, uid), f.mode === 'lien' ? 'Dossier créé et partagé avec l’auditeur.' : 'Code d’accès prêt : les pièces seront téléchargées pour être transmises.');
      if (r && r.ok) { garde = true; auditCleGarder(a.id, c.info.cleId, c.brut); onOuvert({ code: c.code, lien: dossier && dossier.lien }); }
    } catch (er) { const e = cloudErreur(er); toast(e.auth ? 'Connexion au service en ligne à renouveler (Paramètres › Sauvegarde & Drive), puis recommencez.' : `Partage impossible : ${e.message || er}`, 'bad'); }
    // 0.92.0-alpha.1 (audit S-m3) : partage ou enregistrement manqué — le dossier déjà créé est supprimé (plus de dossier partagé oublié en ligne)
    if (dossier && !garde) { try { await auditCloudSupprimer(fid, dossier, dossier.id); } catch (e2) { toast(`Le dossier « ${dossier.nom} » créé en ligne n’a pas pu être supprimé : supprimez-le à la main dans votre ${cloud.F ? cloud.F.nom : 'Drive'}.`, 'warn'); } }
    setBusy(false);
  };
  return (
    <FormSheet title="Ouvrir l’accès de l’auditeur" onClose={onClose} onSave={ouvrir} saveLabel={busy ? 'Préparation…' : f.mode === 'lien' ? 'Créer le dossier et partager' : 'Préparer le code d’accès'}>
      <div className="space-y-3" data-audit-partage-ouvrir="">
        <div className="flex flex-wrap gap-2">
          <Btn kind={f.mode === 'lien' ? 'primary' : undefined} aria-pressed={f.mode === 'lien'} disabled={!fid} onClick={() => set('mode', 'lien')} data-audit-mode="lien">🔗 Dossier en ligne partagé</Btn>
          <Btn kind={f.mode === 'paquet' ? 'primary' : undefined} aria-pressed={f.mode === 'paquet'} onClick={() => set('mode', 'paquet')} data-audit-mode="paquet">📦 Pages à télécharger</Btn>
        </div>
        {f.mode === 'lien' ? <p className="help">{`Un dossier est créé dans votre ${cloud.F.nom}, à part du dossier de synchronisation, et partagé en lecture seule avec l’adresse de l’auditeur : ${cloud.F.nom} lui envoie le lien. Il n’a jamais accès à votre base.`}</p>
          : <p className="help" data-audit-sans-lien="">{fid ? 'Chaque pièce est téléchargée en page chiffrée, à transmettre vous-même (e-mail, clé USB). Une page déjà transmise ne peut pas être reprise.' : 'Lien possible avec Google Drive ou OneDrive relié dans Paramètres › Sauvegarde & Drive. Sinon, chaque pièce est téléchargée en page chiffrée, à transmettre vous-même (e-mail, clé USB) ; une page déjà transmise ne peut pas être reprise.'}</p>}
        <Field label="E-mail de l’auditeur" champ="emails" help={f.mode === 'lien' ? 'Son compte Google ou Microsoft. Plusieurs adresses : séparées par une virgule.' : 'Facultatif (repère dans le journal).'}><TI value={f.emails} onChange={(v) => set('emails', v)} placeholder="auditeur@organisme.fr" aria-label="E-mail de l’auditeur" data-audit-emails="" /></Field>
        <Field label="Accès jusqu’au" champ="expireLe" help="Rappel affiché à cette date pour retirer l’accès (le service en ligne ne le retire pas seul)."><DI value={f.expireLe} onChange={(v) => set('expireLe', v)} /></Field>
        <Notice tone="info" title="Comment l’auditeur lit les pièces">Chaque pièce est une page chiffrée : il la télécharge, l’ouvre dans son navigateur et saisit le code d’accès que vous lui communiquez à part (téléphone, SMS). Œnotrack lui est inutile.</Notice>
      </div>
    </FormSheet>
  );
}
// chapitre « Partage avec l'auditeur »
function AuditPartageSec({ a, m, regs }) {
  const { db, act, confirm, toast, uid, cloud } = useApp(); const clos = a.statut === 'clos'; const today = todayISO();
  const [envoi, setEnvoi] = useState(null); const [ouvrir, setOuvrir] = useState(false); const [code, setCode] = useState(null);
  const [dem, setDem] = useState(''); const [busy, setBusy] = useState(''); const [codeSaisi, setCodeSaisi] = useState('');
  const P = useAuditPieceOctets({ a, m, regs }); const etat = auditPartageEtat(a, today); const p = a.partage || {};
  const cle = auditCleLocale(a); const ouvert = etat === 'ouvert' || etat === 'expire';
  const admin = !securiteActive(db) || peut(db, uid, 'utilisateurs');
  const ajouterDemande = () => { const r = act((d) => auditDemandeSave(d, a.id, { texte: dem }, uid), 'Demande notée.'); if (r && r.ok) setDem(''); };
  const envoyer = async ({ piece, demandeId }) => {
    setEnvoi(null); setBusy('envoi');
    try {
      const canal = ouvert ? (auditPartageLien(a) ? 'lien' : 'paquet') : 'surplace'; let fichier = null;
      if (canal !== 'surplace') {
        if (!cle) { toast('Saisissez d’abord le code d’accès de cet audit (encadré « Accès »).', 'bad'); setBusy(''); return; }
        const norme = auditPieceNorm(db, a, m, null, piece) || { ...piece, titre: piece.id }; const o = await P.octets(norme); if (!o) { toast('Pièce illisible : rien n’a été envoyé.', 'bad'); setBusy(''); return; }
        const n = (a.envois || []).length + 1; const nom = auditFichierNom(n, norme.titre, LANGUE); // 0.92.0-alpha.1 (audit S-m4) : nom neutre, titre dans la page chiffrée
        const html = await auditPageChiffree({ titre: norme.titre, nom: o.nom, mime: o.mime, octets: o.octets, brut: cle, info: p.code, langue: LANGUE, exploitation: (db.entreprise || {}).nom || '', audit: a.nom, le: todayISO() });
        const blob = new Blob([html], { type: 'text/html' });
        if (canal === 'lien') fichier = { nom, ref: await logoOccupation(() => auditCloudEnvoyer(p.fournisseur, p.dossier, nom, blob)), taille: blob.size };
        else { const r0 = await saveFile(nom, blob, 'text/html'); if (!r0.ok) { if (!r0.declined) toast(failMsg(r0), 'bad'); setBusy(''); return; } fichier = { nom, taille: blob.size }; }
      }
      const r = act((d) => auditEnvoiAjouter(d, a.id, { piece, demandeId, canal, fichier }, uid), canal === 'lien' ? 'Pièce déposée dans le dossier de l’auditeur.' : canal === 'paquet' ? 'Page chiffrée enregistrée : transmettez-la à l’auditeur.' : a.compte && !a.compte.retireLe ? 'Pièce communiquée (visible par le compte auditeur sur place).' : 'Pièce notée comme communiquée sur place.');
      if (r && r.ok && r.remplaceFichier && canal === 'lien') { try { await auditCloudSupprimer(p.fournisseur, p.dossier, r.remplaceFichier); } catch (e) { toast('Ancienne version à supprimer à la main dans le dossier en ligne.', 'warn'); } }
    } catch (er) { const e = cloudErreur(er); toast(e.auth ? 'Connexion au service en ligne à renouveler (Paramètres › Sauvegarde & Drive).' : `Envoi impossible : ${e.message || er}`, 'bad'); }
    setBusy('');
  };
  const retirer = async (e) => {
    if (!(await confirm({ title: `Retirer « ${e.piece.titre} » ?`, body: e.canal === 'paquet' ? 'La page a été transmise par fichier : elle ne peut pas être reprise chez l’auditeur. Le retrait est seulement noté.' : e.canal === 'lien' ? 'Le fichier est supprimé du dossier de l’auditeur. Une copie qu’il aurait déjà téléchargée reste chez lui.' : 'La pièce n’est plus visible par le compte auditeur sur place.', ok: 'Retirer', danger: true }))) return;
    if (e.canal === 'lien' && e.fichier && e.fichier.ref) { try { await auditCloudSupprimer(p.fournisseur, p.dossier, e.fichier.ref); } catch (er) { const x = cloudErreur(er); toast(x.auth ? 'Connexion au service en ligne à renouveler (Paramètres › Sauvegarde & Drive).' : `Retrait impossible : ${x.message || er}`, 'bad'); return; } }
    act((d) => auditEnvoiRetirer(d, a.id, e.id, uid), 'Pièce retirée.');
  };
  const finPartage = async (sansQuestion) => {
    if (!sansQuestion && !(await confirm({ title: 'Mettre fin au partage ?', body: 'L’auditeur perd l’accès au dossier et les fichiers en sont supprimés. Tout reste noté dans l’audit.', ok: 'Fin du partage', danger: true }))) return false;
    if (auditPartageLien(a)) {
      try { for (const e of auditEnvoisActifs(a)) if (e.canal === 'lien' && e.fichier && e.fichier.ref) await auditCloudSupprimer(p.fournisseur, p.dossier, e.fichier.ref); for (const x of (p.permissions || [])) await auditCloudRetirerAcces(p.fournisseur, p.dossier, x.id); }
      catch (er) { const x = cloudErreur(er); toast(x.auth ? 'Connexion au service en ligne à renouveler (Paramètres › Sauvegarde & Drive).' : `Fin du partage impossible : ${x.message || er}`, 'bad'); return false; }
    }
    const r = act((d) => auditPartageFermer(d, a.id, uid), 'Partage terminé : l’auditeur n’a plus accès.'); return !!(r && r.ok);
  };
  const retirerCompte = async (sansQuestion) => { if (!sansQuestion && !(await confirm({ title: 'Retirer le compte auditeur ?', body: 'Il ne pourra plus se connecter. Le compte reste dans le journal.', ok: 'Retirer', danger: true }))) return; act((d) => auditCompteRetirer(d, a.id, uid), 'Compte auditeur retiré.'); };
  const saisirCode = async () => { const brut = await auditCodeVerifier(codeSaisi, p.code); if (!brut) { toast('Code d’accès incorrect.', 'bad'); return; } auditCleGarder(a.id, p.code.cleId, brut); setCodeSaisi(''); toast('Code reconnu : vous pouvez envoyer depuis cet appareil.'); setBusy(''); };
  const E = [...(a.envois || [])].reverse(); const D = a.demandes || [];
  const titrePiece = (e) => (e.piece.type === 'piece' ? auditPieceNom(e.piece.id) : e.piece.titre);
  return (
    <div className="space-y-5" data-audit-partage="">
      {P.cache}
      <Aide id="audit-partage" resume="Communiquez à l’auditeur, au fil de ses demandes, rapports, registres et documents ; retirez-les quand vous voulez.">
        <p>Deux accès possibles : un dossier en ligne de votre Google Drive ou OneDrive, partagé avec l’e-mail de l’auditeur, ou des pages à télécharger que vous transmettez vous-même ; chaque pièce est une page chiffrée qu’il ouvre avec un code communiqué à part. Pour une visite à la cave, montrez les pièces vous-même sur votre poste. Tout ce qui est communiqué ou retiré est noté dans l’audit. Une copie déjà téléchargée par l’auditeur reste chez lui.</p>
      </Aide>
      {etat === 'expire' ? <Notice tone="warn" title="Date d’accès de l’auditeur dépassée">{`Accès prévu jusqu’au ${fmtDate(p.expireLe)} : mettez fin au partage s’il n’en a plus besoin.`}</Notice> : null}
      <Sec title={`Demandes de l’auditeur (${D.length})`}>
        {!clos ? <div className="mb-2 flex flex-wrap gap-2"><input className="inp" style={{ flex: '1 1 260px', width: 'auto' }} value={dem} onChange={(e) => setDem(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && dem.trim()) ajouterDemande(); }} placeholder="ex. Registre des pesées 2026, FDS du métabisulfite…" aria-label="Nouvelle demande de l’auditeur" data-audit-demande-texte="" /><Btn onClick={ajouterDemande} disabled={!dem.trim()} data-audit-demande-ajouter="">＋ Demande</Btn></div> : null}
        {D.length ? <div className="space-y-1">{D.map((d) => { const N = (a.envois || []).filter((e) => e.demandeId === d.id && auditEnvoiActif(e)).length; return (
          <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2" data-audit-demande={d.id} data-statut={d.statut}>
            <span className="min-w-0 flex-1" translate="no">{d.texte}</span><Chip tone={AUDIT_DEMANDE_TONS[d.statut]}>{(AUDIT_DEMANDE_STATUTS.find((s) => s[0] === d.statut) || ['', ''])[1]}</Chip>{N ? <span className="text-xs text-ink2">{`${N} pièce(s)`}</span> : null}
            {!clos ? <><Btn size="sm" kind="primary" onClick={() => setEnvoi({ demandeId: d.id })} data-audit-demande-repondre={d.id}>Répondre</Btn>{d.statut === 'ouverte' ? <Btn size="sm" kind="ghost" onClick={() => act((x) => auditDemandeStatut(x, a.id, d.id, 'sansobjet'))}>Sans objet</Btn> : <Btn size="sm" kind="ghost" onClick={() => act((x) => auditDemandeStatut(x, a.id, d.id, 'ouverte'))}>Rouvrir</Btn>}</> : null}
          </div>); })}</div> : <p className="help">Notez ici ce que l’auditeur demande, puis répondez en lui communiquant les pièces.</p>}
      </Sec>
      <Sec title={`Pièces communiquées (${auditEnvoisActifs(a).length})`} right={!clos ? <Btn kind="primary" disabled={!!busy} onClick={() => setEnvoi({})} data-audit-communiquer="">{busy === 'envoi' ? 'Envoi…' : '＋ Communiquer une pièce'}</Btn> : null}>
        {E.length ? <Tbl rows={E} cols={[
          { h: 'Pièce', r: (e) => <span translate={e.piece.type === 'piece' ? undefined : 'no'}>{titrePiece(e)}</span> },
          { h: 'Canal', r: (e) => <Chip tone="info">{auditCanalTexte(e.canal)}</Chip> },
          { h: 'Le', r: (e) => <span className="num">{fmtDateHeure(e.le)}</span> },
          { h: 'État', r: (e) => (auditEnvoiActif(e) ? <Chip tone="ok" data-audit-envoi-etat="actif">communiquée</Chip> : <Chip data-audit-envoi-etat="retiree">{e.motif === 'remplace' ? 'remplacée' : e.motif === 'fin' ? 'fin du partage' : `retirée le ${fmtDate(e.retireLe)}`}</Chip>) },
          { h: '', r: (e) => (auditEnvoiActif(e) && !clos ? <Btn size="sm" kind="ghost" onClick={() => retirer(e)} data-audit-retirer={e.id}>Retirer</Btn> : null) }]} /> : <p className="help">Aucune pièce communiquée.</p>}
      </Sec>
      <Sec title="Accès de l’auditeur">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))' }}>
          <div className="card space-y-2 p-4" data-audit-acces-lien={etat}>
            <b>🔗 Dossier en ligne ou pages à télécharger</b>
            {etat === 'aucun' || etat === 'ferme' ? <>
              <p className="help">{etat === 'ferme' ? `Partage terminé le ${fmtDate(p.fermeLe)}.` : 'Aucun accès ouvert.'}</p>
              {!clos ? <Btn kind="primary" onClick={() => setOuvrir(true)} data-audit-partage-ouvrir-btn="">Ouvrir l’accès de l’auditeur</Btn> : null}
            </> : <>
              <div className="text-sm"><span>{auditPartageLien(a) ? `Dossier « ${p.dossier.nom} » partagé avec ${(p.emails || []).join(', ')}.` : 'Pages chiffrées téléchargées, à transmettre vous-même.'}</span>{p.expireLe ? <> <span>{`Accès jusqu’au ${fmtDate(p.expireLe)}.`}</span></> : null}</div>
              {auditPartageLien(a) && p.dossier.lien ? <a className="btn btn-sm" href={lienNorm(p.dossier.lien)} target="_blank" rel="noopener noreferrer" data-audit-lien="">Ouvrir le dossier ↗</a> : null}
              {!cle ? <div className="space-y-1" data-audit-code-saisir=""><p className="help">Pour envoyer depuis cet appareil, saisissez le code d’accès de cet audit.</p><div className="flex flex-wrap gap-2"><input className="inp num" style={{ width: '14em' }} value={codeSaisi} onChange={(e) => setCodeSaisi(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" aria-label="Code d’accès de l’audit" /><Btn size="sm" onClick={saisirCode} disabled={!codeSaisi.trim()}>Valider le code</Btn></div></div> : null}
              <Btn kind="danger" onClick={() => finPartage(false)} data-audit-partage-fin="">Fin du partage</Btn>
            </>}
          </div>
          {/* 0.92.0-alpha.1 (audit S-M2, choix validé) : plus de nouveau compte auditeur sur place ; un compte déjà créé reste affiché et se retire */}
          <div className="card space-y-2 p-4" data-audit-acces-compte={a.compte && !a.compte.retireLe ? 'actif' : a.compte ? 'retire' : 'aucun'}>
            <b>👤 Visite sur place</b>
            {a.compte && !a.compte.retireLe ? <>
              <div className="text-sm"><span>{`Compte auditeur « ${a.compte.identifiant} »`}</span>{a.compte.expireLe ? <> <span>{`jusqu’au ${fmtDate(a.compte.expireLe)}`}</span></> : null}</div>
              <Notice tone="warn" title="Ne laissez pas l’auditeur seul devant le poste"><span data-audit-compte-avert="">Ce compte ne montre que les pièces communiquées, mais un identifiant ne protège pas d’une personne qui utilise les outils du navigateur : toute la base est sur ce poste. Les nouveaux comptes sur place ne sont plus proposés ; retirez celui-ci dès que la visite est finie.</span></Notice>
              {admin ? <Btn kind="danger" onClick={() => retirerCompte(false)} data-audit-compte-retirer="">Retirer le compte</Btn> : <p className="help">Seul un administrateur peut retirer le compte auditeur.</p>}
            </> : <>
              {a.compte ? <p className="help">{`Compte auditeur « ${a.compte.identifiant} » retiré le ${fmtDate(a.compte.retireLe)}.`}</p> : null}
              <p className="help" data-audit-sur-place="">Montrez vous-même les pièces sur votre poste, sans laisser l’auditeur seul devant l’écran : toute la base est sur ce poste, et un identifiant ne protège pas d’une personne qui utilise les outils du navigateur. Pour lui laisser un document, communiquez-le en page chiffrée (dossier en ligne ou page à télécharger).</p>
            </>}
          </div>
        </div>
      </Sec>
      {envoi ? <AuditEnvoiSheet a={a} m={m} demandeId0={envoi.demandeId} onEnvoyer={envoyer} onClose={() => setEnvoi(null)} /> : null}
      {ouvrir ? <AuditPartageOuvrirSheet a={a} onClose={() => setOuvrir(false)} onOuvert={(x) => { setOuvrir(false); setCode(x); }} /> : null}
      {code ? <AuditCodeSheet code={code.code} lien={code.lien} onClose={() => setCode(null)} /> : null}
    </div>
  );
}
// à la clôture de l'audit : proposer de tout retirer (choix validé)
async function auditClotureRetirer({ a, confirm, act, uid, toast }) {
  const ouvert = ['ouvert', 'expire'].includes(auditPartageEtat(a, todayISO())); const compte = !!(a.compte && !a.compte.retireLe);
  if (!ouvert && !compte) return;
  if (!(await confirm({ title: 'Retirer aussi l’accès de l’auditeur ?', body: 'Le dossier partagé est vidé et l’accès retiré ; le compte sur place est désactivé. Vous pouvez garder l’accès quelques jours pour son rapport et le retirer ensuite.', ok: 'Tout retirer', cancel: 'Garder l’accès pour l’instant', danger: true }))) return;
  const p = a.partage || {};
  // 0.92.0-alpha.1 (audit S-m2) : le compte sur place est retiré d'abord (rien ne dépend du réseau) ; un échec du service en ligne est dit à part
  if (compte) act((d) => auditCompteRetirer(d, a.id, uid), 'Compte auditeur retiré.');
  if (ouvert) {
    if (auditPartageLien(a)) { try { for (const e of auditEnvoisActifs(a)) if (e.canal === 'lien' && e.fichier && e.fichier.ref) await auditCloudSupprimer(p.fournisseur, p.dossier, e.fichier.ref); for (const x of (p.permissions || [])) await auditCloudRetirerAcces(p.fournisseur, p.dossier, x.id); } catch (er) { const e = cloudErreur(er); toast(e.auth ? 'Le dossier en ligne est encore partagé : renouvelez la connexion au service (Paramètres › Sauvegarde & Drive), puis « Fin du partage ».' : `Le dossier en ligne est encore partagé (${e.message || er}) : recommencez « Fin du partage ».`, 'bad'); return; } }
    act((d) => auditPartageFermer(d, a.id, uid), 'Partage terminé : l’auditeur n’a plus accès.');
  }
}
// ce que voit le compte auditeur sur place
function EspaceAuditeur({ onDeconnexion }) {
  const { db, R, uid } = useApp(); const u = utilisateurDe(db, uid); const c = auditCompteDe(u); const a = c && auditDe(db, c.auditId); const m = a ? auditModele(db, a.modeleId) : null;
  const [vue, setVue] = useState(null); const [doc, setDoc] = useState(null);
  const regs = useAuditRegistres(a); // 0.183.0-alpha.1 : à la fin de la période de l'audit
  const refus = auditCompteRefus(db, u, todayISO());
  const L = a ? auditEnvoisActifs(a) : [];
  return (
    <div className="wrap space-y-4 py-4" data-espace-auditeur="">
      <div className="flex flex-wrap items-center gap-3"><Brand size={30} /><div className="min-w-0 flex-1"><h1 className="text-xl font-semibold">Espace auditeur</h1><div className="text-sm text-ink2">{a ? <><span translate="no">{(db.entreprise || {}).nom || ''}</span> · <span>{a.nom}</span> · <span>{`période du ${fmtDate(a.debut)} au ${fmtDate(a.fin)}`}</span></> : null}</div></div><Btn onClick={onDeconnexion} data-espace-auditeur-sortir="">Déconnexion</Btn></div>
      {refus ? <Notice tone="bad" title="Accès terminé">{refus}</Notice> : !L.length ? <Notice tone="info" title="Aucune pièce pour l’instant">L’exploitation vous communique ici les pièces que vous demandez.</Notice> : (
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,300px),1fr))' }}>{L.map((e) => (
          <button key={e.id} type="button" className="card p-3 text-left" onClick={() => { if (e.piece.type === 'doc') { const d = (db.docs || []).find((x) => x.id === e.piece.id); if (d) setDoc(d); } else setVue(e.piece); }} data-espace-piece={`${e.piece.type}:${e.piece.id}`}>
            <b translate={e.piece.type === 'piece' ? undefined : 'no'}>{e.piece.type === 'piece' ? auditPieceNom(e.piece.id) : e.piece.titre}</b><div className="text-xs text-ink2">{`Communiquée le ${fmtDateHeure(e.le)}`}</div>
          </button>))}</div>)}
      {vue && a && !refus ? <Sheet wide title={vue.type === 'piece' ? auditPieceNom(vue.id) : vue.titre} sub="Lecture seule" onClose={() => setVue(null)}><div className="report" data-espace-piece-vue=""><AuditPieceRendu piece={vue.type === 'piece' ? { ...vue, titre: auditPieceNom(vue.id) } : vue} a={a} m={m} regs={regs} /></div></Sheet> : null}
      {doc && !refus ? <DocViewer doc={doc} onClose={() => setDoc(null)} /> : null}
    </div>
  );
}
