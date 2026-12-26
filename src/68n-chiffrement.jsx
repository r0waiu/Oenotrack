/* ============ CHIFFREMENT (mot de passe de l'équipe) ET RAPPEL DE SAUVEGARDE (0.29.0-alpha.1) ============ */
// demande du mot de passe (réglée par l'application) : (entete { sel, iter, cleId }, raison) → Promise<clé | null>
let CHIFFRE_DEMANDER = null;
// texte qui quitte l'appareil (sauvegarde, Drive, fichier de synchronisation) : chiffré si le réglage commun l'exige
async function sauvTexteSortie(db, texte, interactif) {
  const reg = chiffrementReglage(db); if (!reg) return texte;
  let k = await chiffrementCleAppareil(reg.cleId);
  if (!k && interactif && CHIFFRE_DEMANDER) k = await CHIFFRE_DEMANDER(reg, 'Le chiffrement est activé pour l’équipe : saisissez son mot de passe pour enregistrer le fichier chiffré.');
  if (!k) throw { chiffre: true, sansCle: true, message: 'Chiffrement activé : saisissez le mot de passe de l’équipe sur cet appareil (Paramètres › Sauvegarde & Drive › Chiffrement).' };
  return chiffrerTexte(k, texte);
}
// texte reçu : déchiffré s'il est chiffré (clé de l'appareil, sinon mot de passe demandé si interactif)
// 0.58.0-alpha.2 (audit A1) : dbExige (base de l'appareil) — fichier de synchronisation en clair refusé quand le chiffrement de l'équipe y est actif
const CHIFFRE_CLAIR_REFUS = 'Fichier en clair refusé : le chiffrement de l’équipe est actif.';
async function sauvTexteEntree(texte, interactif, dbExige) {
  const env = enveloppeChiffree(texte);
  if (!env && dbExige && chiffrementReglage(dbExige)) throw { chiffre: true, clair: true, message: CHIFFRE_CLAIR_REFUS };
  if (!env) return texte;
  let k = await chiffrementCleAppareil(env.chiffrement.cleId);
  if (!k && interactif && CHIFFRE_DEMANDER) k = await CHIFFRE_DEMANDER(env.chiffrement, 'Ce fichier est chiffré : saisissez le mot de passe de chiffrement de l’équipe.');
  if (!k) throw { chiffre: true, sansCle: true, message: env.chiffrement.cleId && chiffrementCleLire() ? 'Fichier chiffré avec un autre mot de passe (changé depuis ?) : saisissez le mot de passe actuel de l’équipe.' : 'Fichier chiffré : saisissez le mot de passe de chiffrement de l’équipe sur cet appareil.' };
  return dechiffrerTexte(k, env);
}
// 0.58.0-alpha.2 (audit A1, A4) : document reçu du dossier partagé → déchiffré (clé de l'équipe), refusé en clair quand le chiffrement est
// actif, puis vérifié par la garde des importations (octets désarmés gardés) ; → { blob, garde } (blob absent : refusé)
async function docRecuVerifier(b, d, dbx) {
  let u = new Uint8Array(await b.arrayBuffer()); const nom = (d && d.nom) || 'document';
  if (octetsChiffres(u)) { const k = await chiffrementCleAppareil(null); if (!k) throw { chiffre: true, sansCle: true, message: 'Document chiffré : saisissez le mot de passe de l’équipe sur cet appareil (Paramètres › Sauvegarde & Drive › Chiffrement).' }; u = await dechiffrerOctets(k, u); }
  else if (chiffrementReglage(dbx)) return { blob: null, garde: { statut: 'suspect', le: todayISO(), famille: '', notes: ['document reçu en clair alors que le chiffrement de l’équipe est actif : refusé'] }, refus: 'document en clair refusé : le chiffrement de l’équipe est actif' };
  let v; try { v = await gardeAnalyser(u, nom, 'document', GARDE_OUTILS); } catch (e) { v = { statut: 'refuse', usage: 'document', raisons: ['vérification impossible (fichier illisible)'], avertissements: [], famille: '', taille: u.length }; }
  const garde = gardeResume(v);
  if (v.statut === 'refuse') return { blob: null, garde, refus: v.raisons[0] || 'refusé' };
  if (v.statut === 'nettoye' && v.octets && d && d.id) docsDesarmesGarder(docsDesarmesPlus(docsDesarmesLire(), [d.id])); // 0.184.0-alpha.1 : la copie du dossier sera remplacée par le document désarmé
  return { blob: new Blob([v.octets || u], v.type ? { type: v.type } : {}), garde };
}
const fichierChiffre = async (blob, k) => new Blob([await chiffrerOctets(k, new Uint8Array(await blob.arrayBuffer()))], { type: 'application/octet-stream' });

// boîte « mot de passe » : saisir (fichier ou réglage existant), activer, changer
function MdpChiffrementDialog({ d, onFin }) {
  const { toast } = useApp(); const [mdp, setMdp] = useState(''); const [conf, setConf] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [voir, setVoir] = useState(false);
  const nouveau = d.mode === 'activer' || d.mode === 'changer';
  const ok = async () => {
    const e = nouveau ? chiffrementMdpErreur(mdp, conf) : (!mdp ? 'Saisissez le mot de passe.' : ''); if (e) { setErr(e); return; }
    setBusy(true); setErr('');
    try {
      if (nouveau) { const k = await chiffrementDeriver(mdp, null, CHIFFRE_ITER); onFin(k); return; }
      const ent = d.entete || {}; const k = await chiffrementDeriver(mdp, ent.sel, ent.iter);
      const bon = ent.temoin ? await chiffrementVerifier(k, ent) : !ent.cleId || k.cleId === ent.cleId;
      if (!bon) { setErr('Mot de passe incorrect.'); setBusy(false); return; }
      { const g = await docsAvantChangementCle(k); if (!g.ok) { setErr(g.message); setBusy(false); return; } } // 0.100.0-alpha.1
      chiffrementRetenir(k); toast('Mot de passe accepté : la clé est gardée sur cet appareil.'); onFin(k);
    } catch (er) { setErr((er && er.message) || 'Calcul de la clé impossible sur cet appareil.'); setBusy(false); }
  };
  return (
    <FormSheet title={d.mode === 'activer' ? 'Activer le chiffrement' : d.mode === 'changer' ? 'Changer le mot de passe de chiffrement' : 'Mot de passe de chiffrement'} onClose={() => onFin(null)} onSave={ok} saveLabel={busy ? 'Calcul de la clé…' : nouveau ? 'Enregistrer' : 'Déverrouiller'} disabled={busy}>
      {d.raison ? <p className="text-sm">{d.raison}</p> : null}
      <Field label={nouveau ? 'Nouveau mot de passe de l’équipe' : 'Mot de passe de l’équipe'} help={nouveau ? `Au moins ${CHIFFRE_MDP_MIN} caractères : une phrase facile à retenir convient.` : ''}><input className="inp" type={voir ? 'text' : 'password'} autoComplete={nouveau ? 'new-password' : 'current-password'} value={mdp} onChange={(e) => setMdp(e.target.value)} autoFocus /></Field>
      {nouveau ? <Field label="Confirmer le mot de passe"><input className="inp" type={voir ? 'text' : 'password'} autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} /></Field> : null}
      <Check checked={voir} onChange={setVoir} label="Afficher le mot de passe" />
      {err ? <Notice tone="bad" title="À corriger">{err}</Notice> : null}
      {nouveau ? <Notice tone="warn" title="Mot de passe perdu = fichiers illisibles">Personne ne peut le retrouver, pas même l’éditeur d’Œnotrack : notez-le dans un endroit sûr. Il n’est jamais enregistré dans la base, dans les sauvegardes ni sur le Drive ; chaque appareil garde seulement sa clé.</Notice> : null}
    </FormSheet>
  );
}

// clé IA commune de l'espace de travail (0.38.0-alpha.1) : rechiffrée avec la nouvelle clé de l'équipe au changement de mot de passe
async function iaCleReChiffrer(db, kNouveau) {
  const r = iaEspaceReglage(db); if (!r || !r.cle) return null; const e = enveloppeChiffree(r.cle); if (!e) return null;
  const ancien = await chiffrementCleAppareil(e.chiffrement.cleId); if (!ancien) return null; // illisible ici : l'administrateur la ressaisira
  try { const v = await dechiffrerTexte(ancien, r.cle); return { cle: await chiffrerTexte(kNouveau, v), cleId: kNouveau.cleId }; } catch (er) { return null; }
}
// carte « Chiffrement » (Paramètres › Sauvegarde & Drive)
// nouveau réglage commun enregistré avec la clé k (activation ou changement de mot de passe) ; la clé IA commune est rechiffrée avec elle
// 0.100.0-alpha.1 : avant de remplacer la clé de l'équipe gardée sur cet appareil, les documents dont la copie locale est libérée (ils ne
// sont plus que dans le dossier relié, chiffrés avec la clé d'avant) sont remis ici — sinon ils ne pourraient plus être relus
async function docsAvantChangementCle(k) {
  const cur = chiffrementCleLire(); const n = Object.keys(DOC_DISTANT.liberes || {}).length; if (!cur || !n || (k && cur.cleId === k.cleId) || !DOC_DISTANT.rapatrier) return { ok: true };
  let x; try { x = await DOC_DISTANT.rapatrier(); } catch (e) { x = { reste: n, message: (e && e.message) || '' }; }
  return x.reste ? { ok: false, message: `${x.reste} document(s) ne sont que dans le dossier relié, chiffrés avec le mot de passe d’avant, et n’ont pas pu être remis sur cet appareil. Reconnectez le dossier, puis recommencez.` } : { ok: true };
}
// 0.124.0-alpha.1 (choix validé « rechiffrer tout de suite ») : au changement du mot de passe, les documents de la base sont notés « à
// rechiffrer » (33f) et la synchronisation est lancée aussitôt : chaque document du dossier relié est réécrit avec le nouveau mot de passe
async function chiffrementEnregistrer(k, { db, act, uid, cloud }, msg) {
  { const g = await docsAvantChangementCle(k); if (!g.ok) { act(() => fail(g.message)); return false; } }
  const nouveau = await chiffrementReglageNouveau(k, uid || ''); const ia = await iaCleReChiffrer(db, k); const avant = chiffrementReglage(db);
  const r = act((d) => { d.settings.chiffrement = nouveau; if (ia) d.settings.ia = { ...d.settings.ia, ...ia }; if (avant && avant.cleId !== k.cleId) docsRechiffrementDebut(d, { cleId: k.cleId, de: avant.cleId, uid }); return okr(); }, msg);
  // 0.125.0-alpha.1 : aussi à l'activation — les copies en clair du dossier relié sont chiffrées puis mises à la corbeille du service (33g)
  if (r && r.ok) { chiffrementRetenir(k); if (cloud && cloud.lie && (!avant || avant.cleId !== k.cleId)) setTimeout(() => cloud.synchroniser(), 300); } return !!(r && r.ok);
}
// 0.124.0-alpha.1 : état du rechiffrement des documents du dossier (carte du chiffrement, Sauvegarde & Drive)
function DocsRechiffrementEtat() {
  const { db, cloud } = useApp(); const x = docsRechiffrementEtat(db); const [absents, setAbsents] = useState(0);
  const sig = x ? x.reste.join('|') : '';
  useEffect(() => { let vivant = true; if (!x || x.fini) { setAbsents(0); return undefined; } (async () => { let n = 0; const lib = (cloud && cloud.etat && cloud.etat.docsLiberes) || {}; for (const id of x.reste) { let la = false; try { la = !lib[id] && await docExiste(id); } catch (e) { la = false; } if (!la) n += 1; } if (vivant) setAbsents(n); })(); return () => { vivant = false; }; }, [sig]);
  if (!x) return null; const p = cloud && cloud.rechiffre;
  return (<div className="mt-2" data-docs-rechiffrement={p ? 'encours' : x.fini ? 'fini' : 'attente'} data-docs-rechiffrement-n={x.n} data-docs-rechiffrement-total={x.total}>
    <Notice tone={x.fini ? 'ok' : p ? 'info' : 'warn'} title={x.fini ? 'Documents du dossier rechiffrés' : 'Rechiffrement des documents du dossier'}>
      <span className="block">{p ? `Rechiffrement en cours : ${Math.min(p.n + 1, p.total)} sur ${p.total}…` : docsRechiffrementTexte(x, absents)}</span>
      {!x.fini && !p && !(cloud && cloud.lie) ? <span className="mt-1 block text-xs text-ink2">Aucun dossier n’est relié sur cet appareil : le rechiffrement se fera depuis un appareil relié au dossier.</span> : null}
      {!x.fini && !p && cloud && cloud.lie ? <span className="mt-2 block"><Btn size="sm" onClick={() => cloud.synchroniser()} data-docs-rechiffrement-reprendre="">Reprendre le rechiffrement</Btn></span> : null}
    </Notice>
  </div>);
}
// 0.125.0-alpha.1 : copies en clair du dossier relié retirées après l'activation du chiffrement (33g) — avancement, bilan
function DossierClairEtat() {
  const { db, cloud } = useApp(); const reg = chiffrementReglage(db); if (!reg || !cloud || !cloud.lie) return null;
  const p = cloud.nettoyage; const e = cloud.etat || {}; const fait = e.clairRetire === reg.cleId; const b = e.clairBilan;
  const local = chiffrementCleLire(); if (!p && !fait && !(local && local.cleId === reg.cleId)) return null;
  const etat = p ? 'encours' : fait ? 'fini' : 'attente';
  return (<div className="mt-2" data-dossier-clair={etat}>
    <Notice tone={p ? 'info' : fait ? (b && b.echecs ? 'warn' : 'ok') : 'info'} title="Copies en clair du dossier relié">
      {p ? <span className="block">{`Copies en clair retirées du dossier : ${Math.min(p.k, p.total)} sur ${p.total}…`}</span> : fait ? clairBilanPhrases(b).map((x) => <span key={x} className="block" data-dossier-clair-bilan="">{x}</span>) : <span className="block">Les copies en clair du dossier seront chiffrées puis mises à la corbeille du service à la prochaine synchronisation.</span>}
      {fait && b && (b.docs || b.historique) ? <span className="mt-1 block text-xs text-ink2">La corbeille du service (Google Drive, OneDrive, Dropbox) les garde environ 30 jours avant de les effacer ; videz-la pour les effacer aussitôt.</span> : null}
      {etat === 'attente' ? <span className="mt-2 block"><Btn size="sm" onClick={() => cloud.synchroniser()} data-dossier-clair-maintenant="">Retirer maintenant</Btn></span> : null}
    </Notice>
  </div>);
}
// 0.92.0-alpha.1 (audit S-M4) : « 🔒 Chiffrer le dossier… » — même activation que la carte du chiffrement, proposée là où le dossier est
// en clair (choix du dossier, bandeau, Sauvegarde & Drive)
function ChiffrerDossierBtn({ kind, size, label, onFait, ...rest }) {
  const { db, act, uid, cloud } = useApp(); const [dlg, setDlg] = useState(null); let dispo = true; try { chSubtle(); } catch (e) { dispo = false; }
  const fin = async (k) => { setDlg(null); if (!k) return; const ok = await chiffrementEnregistrer(k, { db, act, uid, cloud }, cloud && cloud.lie ? 'Chiffrement activé : les copies en clair du dossier sont retirées à la suite.' : 'Chiffrement activé : le dossier ne contiendra plus que des fichiers chiffrés.'); if (ok && onFait) onFait(); };
  return <><Btn kind={kind || 'primary'} size={size} disabled={!dispo} title={dispo ? undefined : 'Le chiffrement demande une connexion sécurisée (https) ou l’application installée.'} onClick={() => setDlg({ mode: 'activer', raison: 'Le dossier et les sauvegardes seront chiffrés avec ce mot de passe, commun à toute l’équipe : chaque personne le saisit une fois sur son appareil.' })} {...rest}>{label || '🔒 Chiffrer le dossier…'}</Btn>{dlg ? <MdpChiffrementDialog d={dlg} onFin={fin} /> : null}</>;
}
function ChiffrementCard() {
  const { db, act, confirm, toast, uid, secu, cloud } = useApp(); const reg = chiffrementReglage(db); const [dlg, setDlg] = useState(null); const [, setN] = useState(0);
  const local = chiffrementCleLire(); const cleOK = !!(reg && local && local.cleId === reg.cleId);
  const autorise = !secu || peut0(db, uid);
  const activer = (mode) => setDlg({ mode, raison: mode === 'activer' ? (cloud && cloud.lie ? 'Les prochaines sauvegardes et la synchronisation avec le Drive seront chiffrées avec ce mot de passe, commun à toute l’équipe. Les fichiers déjà dans le dossier relié en clair seront chiffrés, puis leurs copies en clair mises à la corbeille du service.' : 'Les prochaines sauvegardes et la synchronisation avec le Drive seront chiffrées avec ce mot de passe, commun à toute l’équipe.') : 'Les documents déjà dans le dossier relié seront rechiffrés aussitôt avec le nouveau mot de passe. Les sauvegardes déjà enregistrées restent lisibles avec l’ancien. Chaque appareil devra saisir le nouveau mot de passe.' });
  const fin = async (k) => {
    const m = dlg && dlg.mode; setDlg(null); if (!k) return;
    if (m === 'activer' || m === 'changer') await chiffrementEnregistrer(k, { db, act, uid, cloud }, m === 'activer' ? (cloud && cloud.lie ? 'Chiffrement activé : les copies en clair du dossier sont retirées à la suite.' : 'Chiffrement activé : prochaines sauvegardes et synchronisations chiffrées.') : (cloud && cloud.lie ? 'Mot de passe de chiffrement changé : les documents du dossier sont rechiffrés à la suite.' : 'Mot de passe de chiffrement changé.'));
    setN((x) => x + 1);
  };
  const desactiver = async () => { if (!(await confirm({ title: 'Désactiver le chiffrement ?', body: 'Les prochaines sauvegardes et la synchronisation avec le Drive seront de nouveau en clair. Les fichiers déjà chiffrés restent lisibles avec le mot de passe.', ok: 'Désactiver', danger: true }))) return; act((d) => { d.settings.chiffrement = { ...(d.settings.chiffrement || {}), actif: false }; return okr(); }, 'Chiffrement désactivé.'); };
  const oublier = async () => { if (!(await confirm({ title: 'Oublier la clé sur cet appareil ?', body: 'Le mot de passe sera redemandé pour la prochaine sauvegarde ou synchronisation.', ok: 'Oublier' }))) return; chiffrementOublierCle(); setN((x) => x + 1); toast('Clé oubliée sur cet appareil.'); };
  let dispo = true; try { chSubtle(); } catch (e) { dispo = false; }
  return (
    <section className="card p-4" aria-labelledby="svch" data-chiffrement={reg ? (cleOK ? 'actif' : 'sans-cle') : 'inactif'}>
      <div className="flex flex-wrap items-center gap-3"><div className="sauv-ic" aria-hidden="true">🔒</div><h3 id="svch" className="text-lg font-semibold">Chiffrement des sauvegardes et du Drive</h3>{reg ? <Chip tone="ok">activé</Chip> : <Chip>désactivé</Chip>}</div>
      <p className="mt-2 text-sm">Un mot de passe commun à l’équipe chiffre (AES-256) ce qui quitte l’appareil : sauvegarde complète, fichier du Drive et ses copies, documents joints envoyés au Drive, fichier de synchronisation. Sur chaque appareil, les données sont aussi chiffrées par le coffre de l’appareil, qui garde la clé de l’équipe.</p>
      {reg ? <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span>Depuis le </span><span className="num">{fmtDate(reg.depuis)}</span><span> · cet appareil :</span>{cleOK ? <Chip tone="ok">clé enregistrée</Chip> : <Chip tone="warn">mot de passe à saisir</Chip>}</div> : null}
      {!dispo ? <div className="mt-2"><Notice tone="warn" title="Indisponible ici">Le chiffrement demande une connexion sécurisée (https) ou l’application installée.</Notice></div> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {!reg ? <Btn kind="primary" disabled={!autorise || !dispo} onClick={() => activer('activer')}>Activer le chiffrement…</Btn> : <>
          {!cleOK ? <Btn kind="primary" disabled={!dispo} onClick={() => setDlg({ mode: 'saisir', entete: reg, raison: 'Saisissez le mot de passe de chiffrement de l’équipe : la clé sera gardée sur cet appareil.' })}>Saisir le mot de passe sur cet appareil</Btn> : <Btn onClick={oublier}>Oublier la clé sur cet appareil</Btn>}
          <Btn disabled={!autorise || !dispo} onClick={() => activer('changer')}>Changer le mot de passe…</Btn><Btn kind="danger" disabled={!autorise} onClick={desactiver}>Désactiver</Btn></>}
      </div>
      <DocsRechiffrementEtat />
      <DossierClairEtat />
      {!autorise ? <p className="help mt-2">Réglage commun : réservé aux profils « Sauvegardes et Drive ».</p> : null}
      <p className="help mt-2">Les appareils restés sur une version antérieure à la 0.29.0-alpha.1 ne peuvent pas lire un Drive chiffré (ils s’arrêtent sans rien écraser) : mettez-les à jour.</p>
      {dlg ? <MdpChiffrementDialog d={dlg} onFin={fin} /> : null}
    </section>
  );
}
const peut0 = (db, uid) => peut(db, uid, 'sauvegarde');

// export de la base complète (chiffré si le réglage l'exige) : utilisé par Paramètres › Sauvegarde et par le rappel
function useExportComplet() {
  const { db, act, toast, confirm } = useApp(); const [busy, setBusy] = useState(false);
  // 0.203.0-alpha.1 (audit L2-07, L2-14) : fichier assemblé par morceaux ; cause d'un échec dite juste ; fichier en clair signalé ; la date de
  // la dernière sauvegarde n'est notée qu'une fois le fichier enregistré (téléchargement ordinaire : confirmé par la personne)
  const exporter = async (opts) => {
    setBusy(true);
    try {
      const clair = opts && opts.clair; const reg = clair ? null : chiffrementReglage(db); let cle = null;
      if (reg) {
        cle = await chiffrementCleAppareil(reg.cleId);
        if (!cle && CHIFFRE_DEMANDER) cle = await CHIFFRE_DEMANDER(reg, 'Le chiffrement est activé pour l’équipe : saisissez son mot de passe pour enregistrer le fichier chiffré.');
        if (!cle) throw { chiffre: true, sansCle: true, message: 'Chiffrement activé : saisissez le mot de passe de l’équipe sur cet appareil (Paramètres › Sauvegarde & Drive › Chiffrement).' };
      }
      const { b, blob } = await logoOccupation(async () => { const x = await buildSauvegardeBlob(db); return { b: x, blob: cle ? await chiffrerBlob(cle, x.blob) : x.blob }; });
      const name = `oenotrack-sauvegarde-${todayISO()}${cle ? '-chiffree' : ''}.json`; const r = await saveFile(name, blob, 'application/json');
      const manque = b.manquants.length ? ` — ${b.manquants.length} fichier(s) introuvable(s) dans ce navigateur` : ''; const ouvert = cle ? '' : ' — fichier non chiffré : gardez-le en lieu sûr';
      if (r.ok && r.lien && !(await confirm({ title: 'La sauvegarde est-elle bien enregistrée ?', ok: 'Oui, elle est enregistrée', cancel: 'Non, je ne la trouve pas', body: <span data-sauvegarde-confirmer=""><span>Cherchez ce fichier dans vos téléchargements :</span>{' '}<b translate="no">{name}</b>{` (${fmtSize(blob.size)}). `}<span>Copiez-le ensuite hors de cet appareil : clé USB, autre ordinateur.</span>{cle ? null : <>{' '}<b data-sauvegarde-clair="">Il n’est pas chiffré : toute personne qui l’obtient peut lire vos données.</b></>}</span> }))) { toast('Sauvegarde non confirmée : la date de la dernière sauvegarde ne change pas.', 'warn'); setBusy(false); return; }
      if (r.ok) { act((d) => { d.meta.derniereExport = todayISO(); return okr(); }, `Sauvegarde complète enregistrée${cle ? ' (chiffrée)' : ''} : ${name} (${fmtSize(blob.size)}, ${b.head.contenu.documents} document(s))${manque}${ouvert}.`); try { window.localStorage.removeItem(RAPPEL_REPORT_KEY); } catch (e) { /* ignoré */ } }
      else if (r.declined) toast('Sauvegarde annulée.'); else toast(failMsg(r), 'bad');
    } catch (er) { toast(sauvErreurMessage(er, sum(db.docs || [], (d) => d.taille)), 'bad'); }
    setBusy(false);
  };
  return { exporter, busy };
}

// rappel discret : base gardée seulement sur cet appareil (pas de Drive) et pas de sauvegarde récente
const RAPPEL_REPORT_KEY = 'oenotrack-rappel-sauvegarde';
function RappelSauvegarde() {
  const { db, cloud, sync, secu, uid, setTab } = useApp(); const { exporter, busy } = useExportComplet(); const [, setN] = useState(0);
  if (secu && !peut(db, uid, 'sauvegarde')) return null;
  let reporte = ''; try { reporte = window.localStorage.getItem(RAPPEL_REPORT_KEY) || ''; } catch (e) { reporte = ''; }
  const lie = !!((cloud && cloud.lie) || (sync && sync.etat && sync.etat.fichierNom && !sync.etat.suspendu && sync.etat.derniereSync && joursEntre(sync.etat.derniereSync, todayISO()) <= 2));
  const e = rappelSauvegardeEtat({ derniere: derniereSauvegarde(db), depuis: (db.meta || {}).creeLe, jours: db.settings.rappelSauvegardeJours, lie, vide: baseVide(db), aujourdhui: todayISO(), reporte, ...syncPanneRappel(cloud) }); // 0.203.0-alpha.1 (audit L2-03) : dossier relié mais synchronisation arrêtée depuis plusieurs jours
  if (!e.montrer) return null;
  const plusTard = () => { try { window.localStorage.setItem(RAPPEL_REPORT_KEY, addDays(todayISO(), 1)); } catch (er) { /* ignoré */ } setN((x) => x + 1); };
  return (
    <div className="wrap pb-3" data-rappel-sauvegarde=""><div className="rappel-sauv">
      <span aria-hidden="true">💾</span><span className="min-w-0 flex-1 text-sm">{e.synchro ? <><span>La synchronisation est arrêtée et vos saisies ne sont que dans ce navigateur ; dernière copie il y a </span><b className="num">{e.jours}</b><span> jour(s).</span></> : e.jamais ? <span>Vos données ne sont enregistrées que dans ce navigateur et n’ont encore jamais été sauvegardées.</span> : <><span>Vos données ne sont enregistrées que dans ce navigateur ; dernière sauvegarde il y a </span><b className="num">{e.jours}</b><span> jour(s).</span></>}</span>
      <Btn size="sm" kind="primary" disabled={busy} onClick={() => exporter()}>{busy ? 'Préparation…' : '⬇ Sauvegarder maintenant'}</Btn><Btn size="sm" onClick={() => setTab('params', 'sauvegarde')}>Drive…</Btn><Btn size="sm" kind="ghost" onClick={plusTard}>Plus tard</Btn>
    </div></div>
  );
}
