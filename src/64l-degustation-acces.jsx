/* ============ DÉGUSTATION — mode simplifié ou expert, séance guidée, accueil des dégustateurs, codes des invités (0.119.0-alpha.1) ============
   Moteur : 16zj (droits, rôles, codes, étapes guidées). Ici :
   - useDgMode : mode de cet appareil pour ce compte (localStorage oenotrack-degustation-mode = { [compte | '_']: 'simple' | 'expert' }),
     borné par le droit « Mode expert » du profil ; DgModeBascule ;
   - DegGuidee : un vin à la fois, pas à pas (œil, nez, bouche, avis, récapitulatif), puis le vin suivant ;
   - DegAccueil : écran des dégustateurs sur l'appareil de l'animateur — sans identifiants, chacun choisit son nom ; avec identifiants,
     un invité saisit son code de séance ; quitter est réservé à l'animateur (la session se verrouille avec les identifiants) ;
   - DegInvites : codes de séance des invités sans compte (montrés une seule fois). */
const DG_MODE_CLE = 'oenotrack-degustation-mode';
const dgModeLire = () => { try { const o = JSON.parse(localStorage.getItem(DG_MODE_CLE) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
function useDgMode() {
  const { db, uid } = useApp(); const k = uid || '_'; const [pref, setPref] = useState(() => dgModeLire()[k] || '');
  const peut = dgDroit(db, uid, 'expert'); const expert = dgModeExpert(db, uid, pref);
  const changer = (v) => { const o = dgModeLire(); if (v) o[k] = v; else delete o[k]; try { localStorage.setItem(DG_MODE_CLE, JSON.stringify(o)); } catch (e) { /* stockage plein : réglage pour cette page seulement */ } setPref(v); };
  return { expert, peut, changer };
}
function DgModeBascule({ mode }) {
  return (<span className="dg-mode flex flex-wrap items-center gap-1" role="group" aria-label="Affichage des résultats" data-dg-mode={mode.expert ? 'expert' : 'simple'}>
    <button type="button" className={cx('opr-tog', !mode.expert && 'on')} aria-pressed={!mode.expert} onClick={() => mode.changer('simple')} data-dg-mode-choix="simple">Affichage simple</button>
    <button type="button" className={cx('opr-tog', mode.expert && 'on')} aria-pressed={mode.expert} disabled={!mode.peut} title={mode.peut ? undefined : 'Votre profil ne donne pas l’affichage détaillé (droit « Mode expert »).'} onClick={() => mode.changer('expert')} data-dg-mode-choix="expert">Affichage détaillé</button>
  </span>);
}
/* ---------- séance guidée : un vin à la fois ---------- */
function DegGuidee({ degId, dgId, voir, onFin }) {
  const { db } = useApp(); const actF = useActFiche(); const d = degDe(db, degId);
  const [echId, setEchId] = useState(() => { const p = d ? degProchainPour(d, dgId) : null; return p ? p.id : ((d && d.echantillons[0]) || {}).id; });
  const [pas, setPas] = useState(0); const [f, setF] = useState(() => dgFicheDe(d && (d.evaluations || []).find((x) => x.echantillonId === echId && x.degustateurId === dgId)));
  // 0.122.0-alpha.1 : le dégustateur peut passer à la fiche expert (la fiche entière) ; son choix est retenu sur l'appareil
  const [expert, setExpert] = useState(() => { const g0 = d ? (d.degustateurs || []).find((x) => x.id === dgId) : null; if (!d) return false; const m = ftNiveauMemoLire()[ftNiveauCle(d, g0)]; return m ? m === 'expert' : d.niveauDefaut === 'expert'; }); // séance d'avant 0.122 : pas à pas, comme avant
  if (!d) return <Empty>Cette dégustation n’existe plus.</Empty>;
  const E = d.echantillons || []; const ech = E.find((e) => e.id === echId) || E[0]; const g = (d.degustateurs || []).find((x) => x.id === dgId) || {}; const B = degBareme(d, db);
  const def = ftDef(db, d); const echC = dgEchFamille(ech, f);
  // 0.123.0-alpha.1 : critères affichés selon une condition (une étape qui n'a plus rien à remplir disparaît)
  const etatC = ftCondEtat(degCriteres(db, d, echC, { anciens: true, tous: true }).flatMap((r) => r.criteres), f, echC.couleur, degEchContexte(db, d, ech)); // contexte du vin : 0.126.0-alpha.1
  const etapes = degGuideeEtapes(db, d, echC, 'simple').map((e) => ({ ...e, criteres: e.criteres.filter((c) => etatC.actif(c.id)) })).filter((e) => e.id === 'recap' || e.questions || e.criteres.length || e.aromes || e.defauts || e.note || e.decision || e.commentaire); const et = etapes[Math.min(pas, etapes.length - 1)]; const i = E.findIndex((e) => e.id === ech.id);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const ouvrir = (id) => { setEchId(id); setPas(0); setF(dgFicheDe((d.evaluations || []).find((x) => x.echantillonId === id && x.degustateurId === dgId))); };
  const enregistrer = () => {
    const r = actF((b) => degEvalSave(b, d.id, { echantillonId: ech.id, degustateurId: dgId, ...f, niveau: 'simple', notes: {} }), 'Fiche enregistrée.'); if (!r || !r.ok) return;
    const reste = E.filter((e) => e.id !== ech.id && !(d.evaluations || []).some((v) => v.echantillonId === e.id && v.degustateurId === dgId)); const nx = reste.find((e) => E.indexOf(e) > i) || reste[0];
    if (nx) ouvrir(nx.id); else if (onFin) onFin();
  };
  const resume = et.id === 'recap' ? degGuideeResume(db, d, dgEchFamille(ech, f), f, 'simple') : [];
  const versExpert = () => { ftNiveauMemoEcrire(ftNiveauCle(d, g), 'expert'); setExpert(true); };
  if (expert) return <DegFicheSaisie degId={d.id} ech0={ech.id} dg0={dgId} voir={voir} seul niveau0="expert" f0={f} onClose={() => { ftNiveauMemoEcrire(ftNiveauCle(d, g), 'simple'); setExpert(false); }} />;
  return (<div className="dg-guidee" data-dg-guidee={`${ech.id}:${dgId}`} data-dg-guidee-etape={et.id}>
    <div className="dg-guidee-tete">
      <span className="lbl">{`Vin ${i + 1} sur ${E.length}`}</span>
      <h3 className="disp text-xl" translate="no" data-dg-guidee-vin="">{degEchNom(d, ech, voir)}</h3>
      {g.nom ? <span className="text-sm text-ink2">{'Dégustateur : '}<b translate="no">{g.nom}</b></span> : null}
      <button type="button" className="linkish text-sm no-print" onClick={versExpert} data-dg-vers-expert="">🔬 Passer à la fiche expert</button>
    </div>
    <ol className="dg-guidee-pas" aria-label="Étapes">{etapes.map((e, k) => <li key={e.id}><button type="button" className={cx('dg-pas', k === pas && 'on', k < pas && 'fait')} aria-current={k === pas ? 'step' : undefined} onClick={() => setPas(k)} data-dg-pas={e.id}><span aria-hidden="true">{e.icone}</span> <span>{e.label}</span></button></li>)}</ol>
    <section className="dg-guidee-corps" data-dg-guidee-corps={et.id}>
      {et.aide ? <p className="help mb-2">{et.aide}</p> : null}
      {et.criteres.map((c) => <DgCritereSaisie key={c.id} c={c} ech={ech} f={f} set={set} />)}
      {et.aromes ? <Group label="Arômes perçus" className="dg-large"><DgDescripteurs nom="aromes" familles={ftAromes(db, def)} value={f.aromes} onChange={(v) => set({ aromes: v })} vide="Touchez une famille, puis les arômes perçus." exemple="Chercher (citron, brioche…)" /></Group> : null}
      {et.note ? <Field label={`Note sur ${B.total}`} champ="note"><NI value={f.note} onChange={(v) => set({ note: v })} aria-label={`Note sur ${B.total}`} data-dg-guidee-note="" style={{ maxWidth: 140 }} /></Field> : null}
      {et.decision ? <Group label="Avis"><div className="flex flex-wrap gap-1.5" role="group" aria-label="Avis">{DG_DECISIONS.map(([id, lab]) => <button key={id} type="button" className={cx('opr-tog dg-gros', f.decision === id && 'on')} aria-pressed={f.decision === id} onClick={() => set({ decision: f.decision === id ? '' : id })} data-dg-avis={id}>{lab}</button>)}</div></Group> : null}
      {et.defauts ? <details className="dg-guidee-defauts" open={f.defauts.length > 0 || undefined}><summary>{f.defauts.length ? `⚠ Altérations (${f.defauts.length})` : '⚠ Une altération ?'}</summary><DgDescripteurs nom="defauts" familles={ftDefauts(db, def)} value={f.defauts} onChange={(v) => set({ defauts: v })} vide="Aucune altération cochée." exemple="Chercher (réduit, bouchon…)" /></details> : null}
      {et.commentaire ? <Field label="Un mot (facultatif)"><TA rows={2} value={f.commentaire} onChange={(v) => set({ commentaire: v })} placeholder="Ce qui vous a marqué…" data-dg-guidee-commentaire="" /></Field> : null}
      {et.questions ? <DegQuestionsSaisie d={d} f={f} set={set} /> : null}{/* 0.180.0-alpha.1 */}
      {et.id === 'recap' ? (resume.length ? <ul className="dg-recap" data-dg-recap={resume.length}>{resume.map((x, k) => <li key={k}><span className="text-ink2">{x.label}</span>{' : '}<b translate="no">{x.valeur}</b></li>)}</ul> : <Empty>Rien de noté pour ce vin : revenez aux étapes, ou passez au suivant.</Empty>) : null}
    </section>
    <div className="dg-guidee-pied">
      {pas > 0 ? <Btn onClick={() => setPas(pas - 1)} data-dg-guidee-precedent="">← Précédent</Btn> : <span />}
      {et.id === 'recap' ? <Btn kind="primary" onClick={enregistrer} data-dg-guidee-enregistrer="">{E.some((e) => e.id !== ech.id && !(d.evaluations || []).some((v) => v.echantillonId === e.id && v.degustateurId === dgId)) ? '✓ Enregistrer et vin suivant' : '✓ Enregistrer'}</Btn> : <Btn kind="primary" onClick={() => setPas(pas + 1)} data-dg-guidee-suivant="">Suivant →</Btn>}
    </div>
  </div>);
}
// séance guidée dans sa fiche (bouton « Déguster » du mode simplifié)
function DegGuideeSheet({ degId, dgId, voir, onClose }) {
  const { db } = useApp(); const d = degDe(db, degId);
  return (<Sheet wide title={<span><span aria-hidden="true">🥂 </span><span>Déguster, un vin à la fois</span></span>} sub={d ? `${d.numero} · ${degTitre(d)}` : ''} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <DegGuidee degId={degId} dgId={dgId} voir={voir} onFin={onClose} />
  </Sheet>);
}
/* ---------- accueil des dégustateurs sur l'appareil de l'animateur ---------- */
function DegAccueil({ degId, onClose }) {
  const { db, confirm, verrouiller, secu } = useApp(); const d = degDe(db, degId);
  const [qui, setQui] = useState(''); const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [merci, setMerci] = useState(''); const [classer, setClasser] = useState(''); // 0.120.0-alpha.1 : choix d'assemblage — classement après les vins
  const quitter = async () => { if (await confirm({ title: 'Quitter l’accueil des dégustateurs ?', body: secu ? 'Réservé à l’animateur : la session sera verrouillée et son mot de passe demandé.' : 'Réservé à l’animateur de la séance.', ok: 'Quitter' })) { onClose(); if (secu && verrouiller) verrouiller(false); } };
  const fermer = () => { if (qui || classer) { setQui(''); setClasser(''); return; } quitter(); };
  if (!d) return <Sheet title="Dégustation introuvable" onClose={onClose}><Empty>Cette dégustation n’existe plus.</Empty></Sheet>;
  const entrer = () => { const g = degInviteParCode(d, code); if (!g) { setErr('Code inconnu : vérifiez-le auprès de l’animateur.'); return; } setErr(''); setCode(''); setMerci(''); setQui(g.id); };
  const g = (d.degustateurs || []).find((x) => x.id === qui); const fait = (id) => (d.evaluations || []).filter((v) => v.degustateurId === id).length;
  return (<Sheet wide title={<span><span aria-hidden="true">👥 </span><span>Accueil des dégustateurs</span></span>} sub={`${d.numero} · ${degTitre(d)}`} onClose={fermer}
    footer={<><Btn onClick={quitter} data-dg-accueil-quitter="">Quitter l’accueil (animateur)</Btn>{qui ? <Btn onClick={() => setQui('')} data-dg-accueil-retour="">J’ai fini</Btn> : null}</>}>
    <div data-dg-accueil={classer ? 'classement' : qui ? 'fiche' : secu ? 'code' : 'noms'}>
      {classer && d.degustateurs.some((x) => x.id === classer) ? (<div data-dg-accueil-classement={classer}><h3 className="disp text-xl mb-2">Classez les essais</h3><DegChoixClasser d={d} dgId={classer} voir={false} gros onFait={() => { setMerci((d.degustateurs.find((x) => x.id === classer) || {}).nom || ''); setClasser(''); }} /></div>)
        : qui && g ? <DegGuidee key={qui} degId={d.id} dgId={qui} voir={false} onFin={() => { if (degChoixActif(d) && !degChoixRangDe(d, g.id)) { setClasser(g.id); setQui(''); return; } setMerci(g.nom); setQui(''); }} /> : (<>
        {merci ? <div className="mb-3" data-dg-accueil-merci=""><Notice tone="ok"><span>{'Merci '}</span><b translate="no">{merci}</b><span>{' : vos fiches sont enregistrées.'}</span></Notice></div> : null}
        {d.statut === 'cloturee' ? <Notice tone="warn">Séance clôturée : plus aucune fiche ne peut être saisie.</Notice> : secu ? (<div className="dg-accueil-code">
          <p className="mb-2">Saisissez le code de séance donné par l’animateur.</p>
          <div className="flex flex-wrap items-end gap-2"><Field label="Code de séance"><input className="inp dg-code-saisie num" inputMode="numeric" autoComplete="off" maxLength={7} value={code} onChange={(e) => { setCode(e.target.value.replace(/[^\d ]/g, '')); setErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); entrer(); } }} aria-label="Code de séance" data-dg-code-saisie="" /></Field><Btn kind="primary" onClick={entrer} data-dg-code-entrer="">Commencer</Btn></div>
          {err ? <p className="champ-erreur mt-1" role="alert" data-dg-code-erreur="">{err}</p> : null}
          <p className="help mt-2">Les dégustateurs qui ont leur compte se connectent sur leur propre appareil.</p>
        </div>) : (<div>
          <p className="mb-2">Touchez votre nom : vous ne verrez que votre fiche. Les résultats s’ouvrent à la clôture de la séance.</p>
          <div className="dg-accueil-noms">{(d.degustateurs || []).map((x) => <button key={x.id} type="button" className="dg-accueil-nom" onClick={() => { setMerci(''); setQui(x.id); }} data-dg-accueil-nom={x.id}><b translate="no">{x.nom}</b><span className="text-xs text-ink2 num">{`${fait(x.id)} / ${(d.echantillons || []).length} vin(s)`}</span></button>)}</div>
        </div>)}
        <p className="help mt-3">Cet écran organise la séance : il ne protège pas d’une personne laissée seule devant l’appareil.</p>
      </>)}
    </div>
  </Sheet>);
}
/* ---------- codes de séance des invités (animateur, identifiants actifs) ---------- */
function DegInvites({ d }) {
  const { db, act } = useApp(); const [vu, setVu] = useState(null);
  const G = d.degustateurs || []; if (!G.length) return null;
  const creer = (g) => { let code = ''; const r = act((b) => { const x = degInviteCode(b, d.id, g.id); if (x.ok) code = x.code; return x; }, null); if (r && r.ok) setVu({ id: g.id, code }); };
  return (<Sec title="Dégustateurs et codes de séance" className="mb-4" data-dg-invites="">
    <div className="grid gap-1.5">{G.map((g) => { const ro = degRoleDe(d, g.id); return (<div key={g.id} className="dg-invite-ligne flex flex-wrap items-center gap-2" data-dg-invite-ligne={g.id}>
      <b translate="no">{g.nom}</b>
      {ro.uid ? <Chip tone="info">{'compte : '}<span translate="no">{utilisateurNom(db, ro.uid)}</span></Chip> : degCodeActif(d, g.id) ? <Chip tone="ok" data-dg-code-actif="">code de séance actif</Chip> : <Chip>{g.operateurId ? 'opérateur sans compte' : 'invité'}</Chip>}
      {!ro.uid && d.statut !== 'cloturee' ? <span className="ml-auto flex gap-1.5"><Btn size="sm" onClick={() => creer(g)} data-dg-code-creer={g.id}>{degCodeActif(d, g.id) ? 'Nouveau code' : 'Créer un code'}</Btn>{degCodeActif(d, g.id) ? <Btn size="sm" kind="ghost" onClick={() => act((b) => degInviteCodeRetirer(b, d.id, g.id), 'Code retiré.')} data-dg-code-retirer={g.id}>Retirer le code</Btn> : null}</span> : null}
      {vu && vu.id === g.id ? <span className="dg-code-montre basis-full" data-dg-code-valeur={vu.code}><span>{'Code de séance : '}</span><b className="num disp text-2xl">{`${vu.code.slice(0, 3)} ${vu.code.slice(3)}`}</b><span className="block text-xs text-ink2">Montré une seule fois : donnez-le à cette personne, puis ouvrez l’accueil des dégustateurs.</span></span> : null}
    </div>); })}</div>
  </Sec>);
}
