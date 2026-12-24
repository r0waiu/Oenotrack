/* ============ ASSISTANTS IA DE L'APPAREIL — INTERFACE (0.169.0-alpha.1) ============
   Moteur : 17aj-ia-assistants.js.
   - <IaChoix usage> : petite liste à côté d'un bouton de l'IA (rendue par IaBouton et IaFichierBouton) — « Sans IA » quand une lecture sans IA
     existe, puis les assistants ; rien s'il n'y a qu'un choix ; dernier choix retenu pour cet usage sur cet appareil ;
   - <LectureIaChoix usage> : même choix, dit avant le dépôt d'un document que l'IA complète d'office (mécanisme de la 0.166, généralisé) ;
   - IaAssistantsCard, IaAssistantForm : Paramètres › Assistant IA (ajouter, modifier, tester, supprimer, assistant par défaut). */
// réécriture de l'écran quand le réglage de l'IA change sur cet appareil (iaConfigEcrire)
function useIaRegle() { const [, maj] = useState(0); useEffect(() => { const f = () => maj((n) => n + 1); window.addEventListener('oenotrack-ia-regle', f); return () => window.removeEventListener('oenotrack-ia-regle', f); }, []); }
// « Maison (Claude) » : le nom donné sur l'appareil ne cache jamais le service qui reçoit l'envoi
const iaNomComplet = (c) => { const s = c.fournisseur === 'perso' ? iaServiceNom(iaServiceCle(c)) : iaFournisseur(c.fournisseur).court; return norm(c.nom) === norm(s) ? c.nom : `${c.nom} (${s})`; };
function iaRetenir(usage, v) { return iaConfigEcrire(iaChoixRetenir(iaConfigLire(), usage, v)); }
function IaChoix({ usage, label, onChange, disabled, defaut }) {
  const { db, toast } = useApp(); useIaRegle(); const u = iaUsageDef(usage); const O = iaChoixOptions(usage, db); const cur = iaChoixActuel(usage);
  if (!u || !O.length || (O.length < 2 && O[0].id === cur && !defaut)) return null;
  const retenu = (iaConfigLire().choixUsages || {})[iaChoixCle(usage)] || ''; const v = defaut && cur !== IA_SANS && !O.some((x) => x.id === retenu) ? '' : cur;
  const choisir = (e) => { if (!iaRetenir(usage, e.target.value)) toast('Impossible d’enregistrer le réglage dans ce navigateur (stockage indisponible).', 'bad'); if (onChange) onChange(e.target.value); };
  return (<span className="ia-choix" data-ia-choix={usage} data-ia-choix-actuel={cur}>
    <ListeSelect className="inp" value={v} onChange={choisir} disabled={disabled} aria-label={label || 'Assistant IA à employer'}>
      {defaut ? <option value="">Assistant par défaut</option> : null}
      {!defaut && !O.some((x) => x.id === cur) ? <option value={cur} hidden>À choisir</option> : null}
      {O.map((x) => (x.id === IA_SANS ? <option key={x.id} value={x.id}>Sans IA</option> : x.id === IA_EQUIPE ? <option key={x.id} value={x.id} data-sub={x.detail}>{`Assistant commun (${x.nom})`}</option> : <option key={x.id} value={x.id} translate="no" data-sub={x.detail}>{x.nom}</option>))}
    </ListeSelect></span>);
}
/* 0.166.0-alpha.1 (demande de l'exploitation du 23/12/2026) : dit avant le dépôt si l'assistant IA complétera la lecture, et laisse le choix sur
   place (réglage de l'usage sur cet appareil, le même que Paramètres › Assistant IA) ; sans assistant : lecture sur l'appareil seule.
   0.169.0-alpha.1 : « Sans IA » ou l'un des assistants, pour tout dépôt de document complété d'office */
const LECTURE_IA_AIDES = {
  bulletins: 'Les bulletins sont d’abord lus sur cet appareil, puis leur texte est envoyé à l’assistant, qui complète la lecture.',
  baremes: 'Les certificats sont d’abord lus sur cet appareil ; leurs pages ne sont envoyées à l’assistant que si cette lecture n’est pas sûre.',
};
function LectureIaChoix({ usage = 'fdsHygiene', lien, onChange }) {
  const { db, setTab } = useApp(); useIaRegle(); const O = iaChoixOptions(usage, db); const A = iaPour(usage); const sans = iaChoixActuel(usage) === IA_SANS; const on = !sans && A.pret;
  if (!O.length) return (<p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink2" data-lecture-ia="absente"><span>Lecture automatique sur cet appareil. Un assistant IA peut la compléter, surtout pour un scan ou une mise en page inhabituelle.</span>{lien ? <Btn size="sm" onClick={() => setTab('params', 'ia')} data-lecture-ia-regler="">Connecter un assistant IA</Btn> : <span>Il se règle dans Paramètres › Assistant IA.</span>}</p>);
  return (<div className="mt-2 text-sm" data-lecture-ia={on ? 'oui' : 'non'}>
    <div className="flex flex-wrap items-center gap-2"><span>🤖 Compléter la lecture avec</span><IaChoix usage={usage} label="Compléter la lecture avec" onChange={onChange} /></div>
    <p className="help">{sans ? 'Les documents sont lus sur cet appareil seulement : rien n’est envoyé.' : !A.pret ? 'Cet assistant n’a pas de clé utilisable : choisissez-en un autre, ou complétez-le dans Paramètres › Assistant IA.' : LECTURE_IA_AIDES[usage] || 'Les documents sont d’abord lus sur cet appareil, puis leur texte (ou l’image d’un scan) est envoyé à l’assistant, qui complète la fiche.'}</p></div>);
}

/* 0.184.0-alpha.1 : document déjà complété par un assistant → le redemander à un autre, pour cette fois (rien n'est retenu). `fait` = nom de
   l'assistant qui a répondu ; onRelire(actif) = réglage de l'assistant choisi. Rien s'il n'y a pas d'autre assistant prêt. */
function IaRelire({ usage, fait, onRelire, disabled, nom }) {
  const { db } = useApp(); useIaRegle(); const O = iaAutresAssistants(usage, db, fait); if (!O.length) return null;
  return (<MenuDeroulant label="↻ Autre assistant" title="Redemander ce document à un autre assistant" menuLabel="Redemander ce document à" aria-label={`Redemander à un autre assistant${nom ? ` — ${nom}` : ''}`} disabled={disabled} data-ia-relire={usage}>{(fermer) => (<>
    <div className="help px-3 py-1">Redemander ce document à</div>
    {O.map((x) => <MenuItem key={x.id} ic="🤖" onClick={() => { fermer(); const A = iaAssistantActif(x.id); if (A && A.pret) onRelire(A); }} data-ia-relire-avec={x.id}><span translate="no">{x.nom}</span></MenuItem>)}</>)}</MenuDeroulant>);
}

/* ---------- Paramètres › Assistant IA : liste des assistants ---------- */
const IA_TEST = { system: 'Tu réponds en français, en une phrase courte.', texte: 'Test de connexion depuis Œnotrack : réponds « Connexion réussie » suivi du nom de ton modèle.', max: 80, delai: 60000 };
async function iaTester(c) { try { const R = await iaDemander(c, IA_TEST); return { ok: true, msg: R.texte.slice(0, 240) || 'Réponse vide (connexion établie).' }; } catch (e) { return { ok: false, msg: (e && e.message) || String(e) }; } }
const IaTestAvis = ({ test }) => (test ? <Notice tone={test.ok ? 'ok' : 'bad'} title={test.ok ? 'Connexion réussie' : 'Échec de la connexion'}>{test.msg}</Notice> : null);
function IaAssistantsCard({ onEcrire }) {
  const { toast, confirm } = useApp(); useIaRegle(); const c = iaConfigLire(); const E = _iaEspace; const L = iaAssistants(c); const S = iaActiveEquipe(c); const equipe = !!(S && (S.pret || (E.reglage.cle && E.etatCle)));
  const A = iaActive(c); const def = iaAssistantDefaut(c, L); const parDefaut = c.source === 'espace' && equipe ? IA_EQUIPE : def ? def.id : '';
  const [form, setForm] = useState(null); const [test, setTest] = useState(null); const [busy, setBusy] = useState('');
  const poser = (r, msg) => { if (!r.ok) { toast(r.msg, 'bad'); return false; } if (!onEcrire(r.config)) return false; if (msg) toast(msg); return true; };
  const tester = async (id, cf) => { setBusy(id); setTest(null); const t = await iaTester(cf); setTest({ id, ...t }); setBusy(''); };
  const supprimer = async (a) => { if (!(await confirm({ title: `Supprimer l’assistant « ${a.nom} » ?`, body: 'Sa clé est effacée de cet appareil, et les usages qui l’employaient reprennent l’assistant par défaut. Les autres appareils ne sont pas concernés.', ok: 'Supprimer', danger: true }))) return; if (poser(iaAssistantRetirer(iaConfigLire(), a.id), 'Assistant supprimé de cet appareil.')) setTest(null); };
  const ligne = (id, nom, service, modele, pret, cle, cf, actions, local) => (
    <li key={id} className="ia-assistant" data-ia-assistant={id} data-ia-assistant-etat={pret ? 'pret' : 'incomplet'} data-ia-assistant-defaut={parDefaut === id ? 'oui' : 'non'}>
      <div className="ia-assistant-nom"><div className="flex flex-wrap items-center gap-2"><b translate="no" className="break-words">{nom}</b>{id === IA_EQUIPE ? <Chip>commun à l’équipe</Chip> : null}{parDefaut === id ? <Chip tone="info">par défaut</Chip> : null}{pret ? <Chip tone="ok">prêt</Chip> : <Chip tone="warn">{cle}</Chip>}</div>
        <div className="text-sm text-ink2 break-words" translate="no">{[service, modele, local].filter(Boolean).join(' · ')}</div></div>
      <div className="flex flex-wrap items-center gap-1">{parDefaut !== id ? <Btn size="sm" onClick={() => poser(iaAssistantDefautSet(iaConfigLire(), id), 'Assistant par défaut enregistré sur cet appareil.')} data-ia-assistant-choisir={id}>Utiliser par défaut</Btn> : null}<Btn size="sm" disabled={!pret || !!busy} onClick={() => tester(id, cf)} data-ia-assistant-tester={id}>{busy === id ? 'Test en cours…' : 'Tester'}</Btn>{actions}</div>
      {test && test.id === id ? <div className="basis-full"><IaTestAvis test={test} /></div> : null}
    </li>);
  return (
    <div className="card space-y-3 p-4" data-ia-perso="">
      <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">Mes assistants</h3><span className="text-sm text-ink2">sur cet appareil</span><span className="ml-auto"><Btn kind={L.length ? undefined : 'primary'} onClick={() => setForm({})} disabled={L.length >= IA_ASSISTANTS_MAX} data-ia-assistant-ajouter="">＋ Ajouter un assistant</Btn></span></div>
      <p className="help">Ajoutez autant d’assistants que de services ou de clés : un même service peut y figurer plusieurs fois. Celui « par défaut » sert partout ; à côté de chaque bouton de l’IA, une petite liste permet d’en prendre un autre, et ce choix est retenu.</p>
      {L.length || equipe ? <ul className="space-y-2" data-ia-assistants={L.length}>
        {L.map((a, k) => ligne(a.id, a.nom, norm(iaFournisseur(a.fournisseur).court) === norm(a.nom) ? '' : iaFournisseur(a.fournisseur).court, a.modele, a.pret, a.fournisseur === 'perso' ? 'adresse et modèle à renseigner' : 'clé à renseigner', iaActivePerso(c, a.id, L),
          <LigneActions titre={a.nom} onModifier={() => { setTest(null); setForm(a); }} onSupprimer={() => supprimer(a)}>{L.length > 1 ? (fermer) => (<>
            <MenuItem ic="↑" disabled={!k} onClick={() => { fermer(); poser(iaAssistantDeplacer(iaConfigLire(), a.id, -1)); }} data-ia-assistant-monter={a.id}>Monter</MenuItem>
            <MenuItem ic="↓" disabled={k === L.length - 1} onClick={() => { fermer(); poser(iaAssistantDeplacer(iaConfigLire(), a.id, 1)); }} data-ia-assistant-descendre={a.id}>Descendre</MenuItem></>) : null}</LigneActions>, [a.fournisseur === 'perso' ? iaServiceNom(iaServiceCle(a)) : '', a.cle ? iaMasque(a.cle) : ''].filter(Boolean).join(' · ')))}
        {equipe ? ligne(IA_EQUIPE, S.nom, '', S.modele, S.pret, 'clé commune indisponible sur cet appareil', S, null) : null}
      </ul> : <p className="text-sm" data-ia-assistants="0">Aucun assistant pour l’instant : ajoutez-en un avec la clé de votre compte, ou installez un modèle sur cet ordinateur.</p>}
      <p className="help" data-ia-en-cours="">En ce moment : {A.pret ? <b><span>{A.source === 'espace' ? 'assistant commun' : 'votre assistant'}</span><span translate="no"> · {iaNomComplet(A)} · {A.modele}</span></b> : <span>aucun assistant utilisable</span>}</p>
      <Check checked={!!c.memoire} onChange={(v) => onEcrire({ ...iaConfigLire(), memoire: v })} label="Garder mes clés pour cette session seulement (jamais enregistrées : à recoller à la prochaine ouverture)" />
      {form ? <IaAssistantForm a={form.id ? form : null} memoire={!!c.memoire} onClose={() => setForm(null)} onOk={(r) => { if (poser(r, 'Assistant enregistré sur cet appareil.')) { setForm(null); setTest(null); } }} /> : null}
    </div>
  );
}
function IaAssistantForm({ a, memoire, onClose, onOk }) {
  const { toast } = useApp(); const c = useMemo(iaConfigLire, []);
  const [f, setF] = useState(() => (a ? { nom: a.nom, fournisseur: a.fournisseur, modele: a.modele, url: a.url } : { nom: '', fournisseur: 'anthropic', modele: '', url: '' })); const [cle, setCle] = useState(null); const [voir, setVoir] = useState(false);
  const [modeles, setModeles] = useState([]); const [busy, setBusy] = useState(''); const [test, setTest] = useState(null); const F = iaFournisseur(f.fournisseur);
  const maj = (p) => { setF((x) => ({ ...x, ...p })); setTest(null); };
  const meme = !!a && iaServiceCle(a) === iaServiceCle({ fournisseur: F.id, url: iaUrlNette(f.url) }); const gardee = meme && cle === null ? a.cle : ''; const saisie = String(cle || '').trim();
  const actif = { ...iaActivePerso(c), nom: f.nom.trim() || F.court, fournisseur: F.id, cle: saisie || gardee, modele: String(f.modele || F.modele).trim(), url: F.id === 'perso' ? iaUrlNette(f.url) : '', web: F.web }; actif.pret = !!actif.modele && (F.id === 'perso' ? /^https?:\/\/\S+$/.test(actif.url) : !!actif.cle);
  const charger = async () => { setBusy('modeles'); try { const M = await iaModeles(actif); setModeles(M); toast(M.length ? `${M.length} modèle(s) disponible(s) : cliquez sur ▾ dans le champ « Modèle » pour choisir.` : 'Aucun modèle renvoyé par le service.'); } catch (e) { toast((e && e.message) || String(e), 'bad'); } setBusy(''); };
  const tester = async () => { setBusy('test'); setTest(null); setTest(await iaTester(actif)); setBusy(''); };
  const valider = () => { const r = iaAssistantEnregistrer(iaConfigLire(), { ...f, ...(cle === null ? {} : { cle: saisie }) }, a ? a.id : ''); if (!r.ok) { ficheErreur(r); toast(r.msg, 'bad'); return; } onOk(r); };
  return (
    <Sheet title={a ? 'Modifier l’assistant' : 'Ajouter un assistant'} sub="Réglage de cet appareil, jamais dans la base" onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={valider} data-ia-assistant-ok="">✓ Enregistrer</Btn></>}>
      <div className="space-y-3" data-ia-assistant-form={a ? a.id : ''}>
        <Field label="Service d’IA" champ="fournisseur"><SI plain value={F.id} onChange={(v) => { maj({ fournisseur: v, modele: '' }); setModeles([]); setVoir(false); }} options={IA_FOURNISSEURS.map((x) => ({ value: x.id, label: x.nom }))} aria-label="Service d’IA" /></Field>
        <p className="help">{F.aide}{F.console ? <> <a className="linkish" href={F.console} target="_blank" rel="noopener noreferrer">Créer une clé ↗</a></> : null}</p>
        <Field label="Nom de l’assistant" champ="nom" help="Pour le reconnaître dans les listes, par exemple « Claude domaine » et « Claude perso »."><TI value={f.nom} onChange={(v) => maj({ nom: v })} placeholder={iaAssistantNomLibre(c, F.court)} aria-label="Nom de l’assistant" /></Field>
        {F.id === 'perso' ? <Field label="Adresse du service (compatible OpenAI)" champ="url" help="Jusqu’à « /v1 » : Œnotrack y ajoute « /chat/completions » et « /models »."><TI value={f.url} onChange={(v) => maj({ url: v })} placeholder="https://api.exemple.com/v1" aria-label="Adresse du service" /></Field> : null}
        <Field label={`Clé API ${F.court}${F.id === 'perso' ? ' (facultative)' : ''}`} champ="cle" help={gardee ? (memoire ? `Gardée pour cette session seulement : ${iaMasque(gardee)}` : `Enregistrée sur cet appareil, chiffrée dans le coffre : ${iaMasque(gardee)}`) : a && a.cle && !meme ? 'Service changé : l’ancienne clé n’est pas reprise. Collez celle de ce service.' : 'Collez ici la clé créée sur le site du service.'}>
          <div className="flex flex-wrap items-center gap-2"><input className="inp min-w-0 flex-1" type={voir ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={cle || ''} onChange={(e) => { setCle(e.target.value); setTest(null); }} placeholder={gardee ? '••••••••' : F.id === 'anthropic' ? 'sk-ant-…' : F.id === 'openrouter' ? 'sk-or-…' : F.id === 'gemini' ? 'AIza…' : 'clé API'} aria-label={`Clé API ${F.court}`} style={{ minWidth: 180 }} data-ia-cle="" />
            <Btn size="sm" onClick={() => setVoir(!voir)}>{voir ? 'Masquer' : 'Afficher'}</Btn>{gardee ? <Btn size="sm" kind="danger" onClick={() => { setCle(''); setTest(null); }}>Effacer</Btn> : null}</div></Field>
        <Field label="Modèle" champ="modele" help={`Par défaut : ${F.modele || 'à saisir'}. Les modèles changent souvent : « Charger la liste des modèles » montre ceux de votre compte.`}>
          <div className="flex flex-wrap items-center gap-2"><ComboLibre className="min-w-0 flex-1" value={f.modele || F.modele} onChange={(v) => maj({ modele: v })} options={modeles.map((m) => ({ value: m.id, label: m.nom || '' }))} placeholder={F.modele || 'nom du modèle'} aria-label="Modèle d’IA" style={{ minWidth: 180 }} data-ia-modele="" />
            <Btn size="sm" disabled={busy === 'modeles' || (!actif.cle && F.id !== 'perso' && F.id !== 'openrouter')} onClick={charger}>{busy === 'modeles' ? 'Chargement…' : 'Charger la liste des modèles'}</Btn></div></Field>
        <div><Btn disabled={!actif.pret || busy === 'test'} onClick={tester}>{busy === 'test' ? 'Test en cours…' : 'Tester la connexion'}</Btn></div>
        <IaTestAvis test={test} />
      </div>
    </Sheet>
  );
}
