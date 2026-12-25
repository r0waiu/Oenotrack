/* ============ ASSISTANT IA — INTERFACE DU SOCLE (0.49.0-alpha.1) : usages, aperçu avant envoi, journal, images, trace ============
   Moteur : 17a-ia-usages.js. À utiliser par toute fonction qui appelle l'IA :
   - const ia = useIaUsage() ; ia.refus(usage) → '' ou raison ; const r = await ia.demander(usage, { system, texte, images, schema, nom })
     → résultat d'iaUsage (r.ok, r.valeur, r.trace) ou null (refus, annulation, erreur : message déjà affiché) ;
   - au niveau 2, avant le premier envoi d'un usage : aperçu de ce qui part (IaApercu, servi par IaApercuHote rendu une fois dans App) :
     « Envoyer cette fois », « Envoyer et ne plus demander pour cet usage » (consentement gardé sur cet appareil), « Annuler » ;
   - iaImagesDepuisFichiers(fichiers, opts) : photos et PDF (pages rendues) → images JPEG en base64 pour la vision ;
   - <IaBouton usage> : bouton « 🤖 … » désactivé avec sa raison quand l'usage n'est pas possible ;
   - <IaTrace ia> : pastille « 🤖 IA » d'un enregistrement proposé par l'IA (S4) ;
   - Paramètres › Assistant IA : IaUsagesCard (interrupteurs, niveaux, accords, niveau 2 réservé au modèle local) et IaJournalCard. */
const IA_APERCU = { ouvrir: null }; // posé par IaApercuHote (une seule instance, dans App)
function IaApercuHote() {
  const [req, setReq] = useState(null);
  useEffect(() => { IA_APERCU.ouvrir = (r) => new Promise((res) => setReq({ ...r, res })); return () => { IA_APERCU.ouvrir = null; }; }, []);
  if (!req) return null;
  const fin = (v) => { const r = req.res; setReq(null); r(v); };
  return <IaApercu req={req} onChoix={fin} />;
}
function IaApercu({ req, onChoix }) {
  const u = iaUsageDef(req.usage) || { nom: req.usage, niveau: 2, envoie: '' }; const c = req.actif || iaPour(req.usage); const local = iaServiceLocal(c);
  const extrait = String(req.texte || '').slice(0, u.chaqueFois ? 200000 : 2500); const reste = String(req.texte || '').length - extrait.length; // 0.60.0-alpha.1 : texte complet quand l'aperçu est demandé à chaque envoi
  return (
    <Sheet title="Ce qui va être envoyé" sub={u.nom} onClose={() => onChoix('annuler')} footer={<>
      <Btn onClick={() => onChoix('annuler')}>Annuler</Btn>
      {u.chaqueFois ? null : <Btn onClick={() => onChoix('toujours')} data-ia-toujours="">Envoyer et ne plus demander pour cet usage</Btn>}
      <Btn kind="primary" onClick={() => onChoix('unefois')} data-ia-unefois="">Envoyer cette fois</Btn></>}>
      <div className="space-y-3" data-ia-apercu={req.usage}>
        <Notice tone="warn" title={`${IA_NIVEAUX[u.niveau].court} · ${IA_NIVEAUX[u.niveau].label}`}>Cet usage envoie des données de votre exploitation à <b translate="no">{iaNomComplet(c)}{c.modele ? ` · ${c.modele}` : ''}</b>{local ? ' (modèle installé sur votre réseau : rien ne sort de l’exploitation)' : ', hors de votre appareil'}. Rien n’est enregistré sans votre relecture.</Notice>
        <div><div className="lbl">Ce qui part</div><p className="text-sm">{u.envoie}</p>{req.envois > 1 ? <p className="text-sm" data-ia-apercu-envois={req.envois}>{`Envoyé en ${req.envois} parties, une demande par partie : toutes sont montrées ci-dessous.`}</p> : null}</div>
        {(req.documents || []).length ? <div data-ia-apercu-docs=""><div className="lbl">Documents joints</div><ul className="text-sm">{req.documents.map((d, k) => <li key={k}>📄 <span translate="no">{d.nom}</span>{` · ${fmt(d.taille)} caractères${d.coupe ? ' (extrait)' : ''}`}</li>)}</ul></div> : null}
        {extrait ? <div><div className="lbl">Texte envoyé</div><pre className="ia-apercu-texte" translate="no">{extrait}{reste > 0 ? `\n… (${reste} caractères de plus)` : ''}</pre></div> : null}
        {(req.images || []).length ? <div><div className="lbl">{`Images envoyées : ${req.images.length}`}</div><div className="ia-apercu-images">{req.images.map((i, k) => <img key={k} src={`data:${i.type};base64,${i.data}`} alt={`Image ${k + 1}`} />)}</div></div> : null}
        <p className="help">Chaque envoi est noté dans le journal de cet appareil (Paramètres › 🤖 Assistant IA), sans son contenu. Vous pouvez désactiver cet usage ou retirer votre accord à tout moment.</p>
        <p className="help" data-ia-apercu-relance="">Si la réponse arrive coupée ou illisible, la même demande est envoyée une seconde fois, une seule, et notée au journal.</p>
      </div>
    </Sheet>
  );
}
// appel d'un usage avec l'aperçu au besoin ; messages d'erreur affichés ; null si rien n'est revenu d'exploitable
function useIaUsage() {
  const { db, toast } = useApp(); const dbRef = useRef(db); dbRef.current = db; useIaRegle();
  const refus = useCallback((id) => iaUsageRefus(iaPour(id), id, iaNiveau2Reglage(dbRef.current)), []);
  const demander = useCallback(async (id, o) => {
    const opts = { ...(o || {}) }; const actif = opts.actif || iaPour(id); delete opts.actif; /* 0.197.0-alpha.1 : assistant choisi par « ↻ Autre assistant » */ // 0.169.0-alpha.1 : assistant figé — celui de l'aperçu est celui qui reçoit
    for (let essai = 0; essai < 2; essai += 1) {
      try {
        const r = await iaUsage(id, opts, { db: dbRef.current, actif });
        if (!r.ok && opts.schema) { toast(r.fin === 'refus' || r.fin === 'coupee' ? r.erreurs[0] : `Réponse de l’IA inutilisable : ${(r.erreurs || [])[0] || 'format inattendu'}. Rien n’a été prérempli.`, 'bad'); return null; }
        // 0.68.0-alpha.1 : validation souple, le reste est gardé ; 0.68.0-alpha.2 : pages ou fichiers non envoyés signalés
        const avert = [iaImagesOmisesTexte((o && o.images && o.images.omises) || []), r.ok ? iaEcartesTexte(r.ecartes) : '', r.ok ? iaCoupesTexte(r.coupes) : '', r.avert || ''].filter(Boolean).join(' ');
        if (r.ok && avert) toast(avert, 'warn');
        return r.ok ? r : null;
      }
      catch (e) {
        if (e && e.consentement && IA_APERCU.ouvrir && essai === 0) {
          const choix = await IA_APERCU.ouvrir({ usage: id, actif, texte: `${opts.system ? `${opts.system}\n\n` : ''}${opts.texte || ''}`, images: iaImagesNorm(opts.images), documents: opts.documents || [] });
          if (choix === 'annuler') return null;
          if (choix === 'toujours') iaConfigEcrire(iaConsentDonner(iaConfigLire(), id, actif));
          opts.consenti = true; continue;
        }
        if (!(e && e.arret)) toast((e && e.message) || 'L’assistant IA n’a pas pu répondre.', 'bad'); return null;
      }
    }
    return null;
  }, [toast]);
  // 0.81.0-alpha.1 (audit de l'IA du plan de nettoyage, N02-N05) : plusieurs envois d'un même usage (parties d'un document) après UN aperçu
  // (tout le texte qui part) ; `concurrence` envois en même temps ; une partie en échec n'arrête pas les autres → [réponse | { ok: false, erreur }]
  const demanderParties = useCallback(async (id, envois, o2) => {
    const E = (envois || []).filter(Boolean); const O = o2 || {}; if (!E.length) return null; const actif = iaPour(id); // toutes les parties partent vers le même assistant
    if (iaConsentRequis(iaConfigLire(), id, actif)) {
      if (!IA_APERCU.ouvrir) { toast('Aperçu de l’envoi indisponible : rien n’a été envoyé.', 'bad'); return null; }
      const texte = E.map((x, k) => `${E.length > 1 ? `——— ${k + 1} / ${E.length} ———\n` : ''}${x.texte || ''}`).join('\n\n');
      const choix = await IA_APERCU.ouvrir({ usage: id, actif, texte: `${E[0].system ? `${E[0].system}\n\n` : ''}${texte}`, images: iaImagesNorm(E.flatMap((x) => x.images || [])), documents: O.documents || [], envois: E.length });
      if (choix === 'annuler') return null;
      if (choix === 'toujours') iaConfigEcrire(iaConsentDonner(iaConfigLire(), id, actif));
    }
    const res = new Array(E.length).fill(null); let suivant = 0; let fait = 0; let arret = null;
    const un = async (k) => {
      try { const r = await iaUsage(id, { ...E[k], consenti: true }, { db: dbRef.current, actif }); res[k] = r.ok ? r : { ok: false, erreur: (r.erreurs || [])[0] || 'format inattendu', fin: r.fin }; }
      catch (e) { if (e && (e.usage || e.config)) { arret = e; return; } res[k] = { ok: false, erreur: (e && e.message) || 'L’assistant IA n’a pas pu répondre.' }; }
      fait += 1; if (O.onProgres) O.onProgres(fait, E.length);
    };
    await Promise.all(Array.from({ length: Math.min(Math.max(1, O.concurrence || 3), E.length) }, async () => { while (!arret && suivant < E.length) { const k = suivant; suivant += 1; await un(k); } }));
    if (arret) { toast(arret.message || 'L’assistant IA n’a pas pu répondre.', 'bad'); return null; }
    const ecartes = res.reduce((n, r) => n + ((r && r.ok && r.ecartes) || []).length, 0); if (ecartes) toast(iaEcartesTexte(new Array(ecartes).fill(1)), 'warn');
    return res;
  }, [toast]);
  return { refus, demander, demanderParties };
}
// explique : raison d'un bouton grisé affichée sous le bouton (pas seulement au survol), avec « Activer cet usage » quand il est désactivé sur
// cet appareil (0.62.0-alpha.1 : bouton de codification par l'IA resté grisé sans explication visible)
function IaBouton({ usage, children, onClick, size = 'sm', busy, explique, ...p }) {
  const ia = useIaUsage(); const [, maj] = useState(0); const raison = ia.refus(usage); const u = iaUsageDef(usage);
  if (!u) return null;
  const b = <Btn size={size} {...p} disabled={!!raison || busy || p.disabled} title={raison || `${u.nom} — ${u.envoie}`} onClick={onClick} data-ia-bouton={usage}>{busy ? <Sablier taille={16} /> : '🤖 '}{children || u.nom}</Btn>;
  const bc = <span className="ia-bouton">{b}<IaChoix usage={usage} disabled={!!busy} /></span>; // 0.169.0-alpha.1 : assistant au choix, à côté du bouton
  return explique && raison ? <>{bc}<IaRefusNotice usage={usage} onActive={() => maj((n) => n + 1)} /></> : bc;
}
// raison du refus d'un usage, en clair : activer l'usage sur cet appareil (accord demandé à l'envoi pour le niveau 2), ou ouvrir les réglages de l'IA
function IaRefusNotice({ usage, onActive }) {
  const { setTab } = useApp(); const ia = useIaUsage(); const [, maj] = useState(0); const raison = ia.refus(usage); const u = iaUsageDef(usage);
  if (!raison || !u) return null; const c = iaPour(usage); const desactive = !!(c && c.pret) && !iaUsageActif(c, usage);
  const activer = () => { const x = iaConfigLire(); iaConfigEcrire({ ...x, usages: { ...(x.usages || {}), [usage]: true } }); maj((n) => n + 1); if (onActive) onActive(); };
  return (<div className="grid w-full basis-full gap-2 rounded-md bg-warnSoft px-3 py-2 text-sm text-warn" role="note" data-ia-refus={usage}>
    <p>{raison}</p>
    {desactive && u.niveau === 2 ? <p className="text-ink">{`Cet usage envoie des données de l’exploitation : ${u.envoie} Il est désactivé par défaut ; une fois activé, ce qui part vous est montré et votre accord est demandé ${u.chaqueFois ? 'avant chaque envoi' : 'avant le premier envoi'}.`}</p> : null}
    <div className="flex flex-wrap gap-2">
      {desactive ? <Btn size="sm" kind="primary" onClick={activer} data-ia-activer={usage}>✓ Activer cet usage sur cet appareil</Btn> : null}
      {setTab ? <Btn size="sm" kind="ghost" onClick={() => setTab('params', 'ia')} data-ia-reglages="">Réglages de l’assistant IA ↗</Btn> : null}
    </div>
  </div>);
}
// pastille « 🤖 IA » : enregistrement relu et validé (par défaut) ; propose : réponse affichée, jamais enregistrée (« à vérifier »)
const IaTrace = ({ ia, propose }) => { const t = propose ? 'Proposé par l’IA, à vérifier' : iaTraceTexte(ia); return t ? <Chip tone="info" title={t} data-ia-trace="">🤖 IA</Chip> : null; };
// photos et PDF → images JPEG (base64) pour la vision ; pages = nombre maximal de pages lues par PDF ; cote = plus grand côté en pixels
async function iaImagesDepuisFichiers(fichiers, opts) {
  const o = { pages: 4, cote: 1600, qualite: 0.85, debut: 1, ...(opts || {}) }; const out = []; const debut = Math.max(1, Math.floor(Number(o.debut) || 1)); // debut : 1re page lue d'un PDF (lecture par lots, 0.49.0-alpha.2)
  const versJpeg = (canvas) => { const k = Math.min(1, o.cote / Math.max(canvas.width, canvas.height)); let c = canvas;
    if (k < 1) { c = document.createElement('canvas'); c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0, c.width, c.height); }
    return { type: 'image/jpeg', data: c.toDataURL('image/jpeg', o.qualite).split(',')[1] || '' }; };
  // 0.68.0-alpha.2 (lot 3, P1-6) : chaque image porte sa légende (fichier, page n sur N) ; pages d'un PDF scanné ou fichiers non envoyés
  // notés dans R.omises (avant : coupés en silence) — sauf lecture par lots (barèmes : opts.debut, tout le document est lu en plusieurs envois)
  const parLots = opts && opts.debut != null; const omises = [];
  for (const f0 of Array.from(fichiers || [])) {
    if (out.length >= IA_IMAGES_MAX) { omises.push({ nom: f0.name, envoyees: 0, total: null }); continue; }
    const g = await gardeFichier(f0, 'ia'); if (!g.file) throw { message: `« ${f0.name} » refusé : ${(g.v.raisons || []).join(', ')}.` };
    const f = g.file;
    if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) {
      await pdfAvecDocument(f, async (doc) => {
        let k = 0; for (let n = debut; n <= Math.min(doc.numPages, debut + o.pages - 1) && out.length < IA_IMAGES_MAX; n += 1) { const pg = await doc.getPage(n); const r = await renduPage(pg, 150); out.push({ ...versJpeg(r.canvas), legende: `« ${f.name} », page ${n} sur ${doc.numPages}` }); k += 1; }
        if (!parLots && k < doc.numPages) omises.push({ nom: f.name, envoyees: k, total: doc.numPages });
      });
    } else out.push({ ...versJpeg(await imageCanvas(f)), legende: `« ${f.name} »` });
  }
  const R = out.filter((i) => i.data); R.omises = omises; return R;
}

// nombre de pages d'un PDF (lecture par lots de IA_IMAGES_MAX pages) ; une image compte pour une page
async function iaPdfNbPages(f) {
  if (!(/pdf/i.test(f.type) || /\.pdf$/i.test(f.name))) return 1;
  const g = await gardeFichier(f, 'ia'); if (!g.file) return 0;
  return pdfAvecDocument(g.file, async (doc) => doc.numPages);
}
/* ---------- Paramètres › Assistant IA : usages et journal ---------- */
function IaUsagesCard() {
  const { db, act, uid, droit } = useApp(); useIaRegle(); const c = iaConfigLire(); const actif = iaActive(c); const regle = iaNiveau2Reglage(db);
  const majC = (patch) => { const n = { ...iaConfigLire(), ...patch }; iaConfigEcrire(n); };
  const basculer = (id, v) => majC({ usages: { ...(c.usages || {}), [id]: v } });
  const retirerAccord = (id) => iaConfigEcrire(iaConsentRetirer(iaConfigLire(), id)); const services = iaConsentServices(c);
  const admin = !securiteActive(db) || droit('utilisateurs');
  return (
    <section className="card p-4 space-y-3" data-ia-usages="">
      <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold">Usages de l’IA</h3><span className="text-sm text-ink2">sur cet appareil</span></div>
      <p className="help">Chaque usage a son interrupteur et son niveau de données. Les usages de niveau 2 envoient des données de votre exploitation : ils sont désactivés par défaut, et un aperçu de ce qui part s’affiche avant le premier envoi. L’IA ne fait que proposer : rien n’est enregistré sans votre relecture, et ce qui l’est garde la mention « 🤖 IA ».</p>
      <Notice tone="info" title="Modèle installé sur l’ordinateur">Pour les usages de niveau 2, préférez un modèle d’IA installé sur votre ordinateur : rien ne sort alors de l’exploitation. Suivez le guide « 🖥 Modèle d’IA installé sur cet ordinateur » plus haut (« Installer et relier pas à pas… »).{iaServiceLocal(actif) ? <b> Le service actuel est local.</b> : null}</Notice>
      {admin ? <Field label="Niveau 2 (données de l’exploitation), pour toute l’équipe"><ListeSelect className="inp" style={{ maxWidth: 520 }} value={regle} onChange={(e) => act((d) => iaNiveau2Set(d, e.target.value, uid), e.target.value === 'local' ? 'Niveau 2 réservé au modèle local.' : 'Niveau 2 permis avec tout service.')} aria-label="Niveau 2 pour toute l’équipe" data-ia-niveau2="">
        <option value="tous">Permis avec tout service, après accord de chaque personne</option><option value="local">Réservé à un modèle installé sur l’ordinateur ou le réseau</option></ListeSelect></Field>
        : <p className="text-sm">{regle === 'local' ? 'Votre administrateur réserve le niveau 2 à un modèle installé sur l’ordinateur ou le réseau.' : 'Niveau 2 permis avec tout service, après votre accord.'}</p>}
      <IaReflexionChoix valeur={iaReflexionReglage(c)} onChange={(v) => majC({ reflexion: v })} />
      <div className="tblwrap"><table className="tbl"><thead><tr><th>Usage</th><th>Niveau</th><th>Ce qui part</th><th>Activé</th></tr></thead>
        <tbody>{IA_USAGES.map((u) => { const on = iaUsageActif(c, u.id); const accord = (c.consentements || {})[u.id]; return (
          <tr key={u.id} data-ia-usage={u.id}><td><b>{u.nom}</b>{u.niveau === 2 && accord ? <div className="text-xs text-ink2">Accord donné le {fmtDate(String(accord).slice(0, 10))} · <span translate="no">{Object.keys(services[u.id] || {}).map(iaServiceNom).join(', ')}</span> · <button type="button" className="linkish" onClick={() => retirerAccord(u.id)}>Retirer l’accord</button></div> : null}<div className="mt-1"><IaChoix usage={u.id} defaut label={`Assistant IA — ${u.nom}`} /></div></td>
            <td><span className={cx('chip', u.niveau === 0 ? 'chip-ok' : u.niveau === 1 ? 'chip-info' : 'chip-warn')} title={IA_NIVEAUX[u.niveau].label}>{IA_NIVEAUX[u.niveau].court}</span></td>
            <td className="text-sm text-ink2">{u.envoie}</td>
            <td><Check checked={on} onChange={(v) => basculer(u.id, v)} label={on ? 'Oui' : 'Non'} /></td></tr>); })}</tbody></table></div>
    </section>
  );
}
// 0.68.0-alpha.1 (audit des prompts, choix validé) : réflexion du modèle, réglage de cet appareil (oenotrack-ia › reflexion)
function IaReflexionChoix({ valeur, onChange }) {
  return (
    <div className="space-y-2" data-ia-reflexion="">
      <div className="lbl">Réflexion du modèle</div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Réflexion du modèle">{IA_REFLEXIONS.map((r) => <button key={r.id} type="button" role="radio" aria-checked={valeur === r.id} className={cx('btn btn-sm', valeur === r.id && 'btn-primary')} onClick={() => onChange(r.id)} data-ia-reflexion-choix={r.id}>{r.label}</button>)}</div>
      <p className="help"><span>{(IA_REFLEXIONS.find((r) => r.id === valeur) || IA_REFLEXIONS[0]).aide}</span> <span>Réglage de cet appareil.</span></p>
    </div>
  );
}
function IaJournalCard() {
  const [L, setL] = useState(iaJournalLire); const B = useMemo(() => iaJournalBilan(L), [L]); const nomU = (id) => (iaUsageDef(id) || { nom: id }).nom;
  return (
    <section className="card p-4 space-y-3" data-ia-journal="">
      <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold">Journal des envois</h3><span className="text-sm text-ink2">{`${L.length} envoi(s) gardé(s) sur cet appareil`}</span>
        <span className="ml-auto"><Btn size="sm" disabled={!L.length} onClick={() => { iaJournalVider(); setL([]); }}>Vider le journal</Btn></span></div>
      <p className="help">Date, usage, niveau, service, modèle et taille de chaque envoi ; jamais son contenu. Ce journal reste sur cet appareil (300 envois au plus).</p>
      {B.length ? <div data-ia-journal-bilan={B.length}><div className="lbl">Quantités par assistant</div>
        <Tbl perso={false} rows={B} cols={[{ h: 'Assistant', r: (x) => <span translate="no">{[x.nom, norm(x.nom) !== norm(iaFournisseur(x.fournisseur).court) ? iaFournisseur(x.fournisseur).court : '', x.modele].filter(Boolean).join(' · ')}</span> }, { h: 'Envois', cls: 'num', r: (x) => fmt(x.n) },
          { h: 'Jetons lus', cls: 'num', r: (x) => (x.lus || x.ecrits ? fmt(x.lus) : '—') }, { h: 'Jetons écrits', cls: 'num', r: (x) => (x.lus || x.ecrits ? fmt(x.ecrits) : '—') }, { h: 'Sans quantité', cls: 'num', r: (x) => (x.sans ? fmt(x.sans) : '—') }]} />
        <p className="help mt-1">Quantités rendues par le service (un jeton : quelques lettres). Œnotrack ne calcule pas de prix : comparez avec le tarif de votre compte.</p></div> : null}
      <Tbl rows={L.slice(0, 60).map((x, i) => ({ ...x, id: `${x.le}-${i}` }))} empty="Aucun envoi pour l’instant." cols={[
        { h: 'Quand', r: (x) => fmtQuand(x.le) }, { h: 'Usage', r: (x) => nomU(x.usage) },
        { h: 'Niveau', r: (x) => <span className={cx('chip', x.niveau === 0 ? 'chip-ok' : x.niveau === 1 ? 'chip-info' : 'chip-warn')}>{(IA_NIVEAUX[x.niveau] || IA_NIVEAUX[0]).court}</span> },
        { h: 'Service', r: (x) => <span translate="no">{`${x.assistant && norm(x.assistant) !== norm(iaFournisseur(x.fournisseur).court) ? `${x.assistant} (${iaFournisseur(x.fournisseur).court})` : iaFournisseur(x.fournisseur).court}${x.modele ? ` · ${x.modele}` : ''}${x.local ? ' (local)' : ''}`}</span> },
        { h: 'Taille', cls: 'num', r: (x) => `${Math.max(1, Math.round(x.taille / 1024))} ko${x.images ? ` · ${x.images} image(s)` : ''}` },
        { h: 'Jetons (lus / écrits)', cls: 'num', r: (x) => (x.jetons ? `${fmt(x.jetons.lus)} / ${fmt(x.jetons.ecrits)}` : '—') },
        { h: 'Résultat', r: (x) => <span className="flex flex-wrap gap-1">{x.ok ? <Chip tone="ok">reçu</Chip> : <Chip tone="bad" title={x.erreur}>échec</Chip>}{x.relance ? <Chip tone="warn" data-ia-journal-relance={x.relance}>{x.relance === 'coupee' ? 'relancé : réponse coupée' : 'relancé : réponse illisible'}</Chip> : null}{x.ecartes ? <Chip tone="warn">{`${x.ecartes} écarté(s)`}</Chip> : null}</span> },
      ]} />
    </section>
  );
}
