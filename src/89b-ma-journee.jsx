/* ============ MA JOURNÉE (0.107.0-alpha.1) — fenêtre ouverte par le bouton « Ma journée » ============
   Choix validés : remplace « À faire » (barre du bas au téléphone ; au bureau, entrée sous « ＋ Opération » du menu latéral) ; chaque ligne
   ouvre le bon formulaire prérempli (valider l'opération prévue, relevé de la cuve, ouillage, entrée d'hygiène, intervention de
   maintenance, vérification) et disparaît une fois saisie. Moteur : 16jj-ma-journee.js (maJournee), seuils : 16ji (suiviSeuils). */

const JOURNEE_PAR_SECTION = 8; // lignes montrées par section avant « Tout voir »
const JOURNEE_TON_TEXTE = { bad: 'urgent', warn: 'en retard', info: 'à faire' };

function JourneeLigne({ l, children, titre, detail, chips }) {
  return (
    <div className="card journee-ligne flex flex-wrap items-center gap-2 p-3" data-journee-ligne={l.cle} data-journee-sorte={l.sorte} data-journee-ton={l.tone}>
      <span className={cx('journee-point', `journee-${l.tone || 'info'}`)} aria-hidden="true" />
      <span className="min-w-0 flex-1" style={{ flexBasis: 200 }}>
        <span className="block font-semibold">{titre}</span>
        {detail ? <span className="block text-xs text-ink2">{detail}</span> : null}
        {chips ? <span className="mt-1 flex flex-wrap gap-1">{chips}</span> : null}
      </span>
      <span className="sr-only">{JOURNEE_TON_TEXTE[l.tone] || ''}</span>
      {children ? <span className="flex flex-wrap gap-1">{children}</span> : null}
    </div>
  );
}

function MaJourneeSheet({ journee, autres, texte, visibles, onTab, onClose }) {
  const { db, R, openOp, openGroupe, openHyg, showCont, showLot, camp, setTab, toast } = useApp();
  const [tout, setTout] = useState({}); const [mt, setMt] = useState(null); const [eq, setEq] = useState(null);
  const lectOps = useLectureSeule('ops'); const lectPrev = useLectureSeule('previsions'); const lectHyg = useLectureSeule('hygiene'); const lectEq = useLectureSeule('equipements');
  const J = journee || { sections: [], n: 0, tons: {} }; const A = journeeAutres(autres); const figee = camp.figee;
  const voirModule = (m, sub) => { onClose(); setTab(m, sub); };
  const prev = (id) => (db.previsions || []).find((p) => p && p.id === id);
  const lotsTexte = (ids) => (ids || []).map((id) => (R.lots[id] || {}).code).filter(Boolean).join(', ');
  const relevesGroupe = (L) => { const ids = uniq(L.map((l) => l.contId)); const r = opMultiPreset(getR(db, todayISO()), ids); if (!r.preset.portionId) { toast('Ces cuves sont vides à cette date.', 'bad'); return; } openOp('suivi', r.preset); };
  const ligne = (l) => {
    if (l.sorte === 'prevision' || l.sorte === 'groupe') {
      const p = prev(l.sorte === 'groupe' ? l.prevIds[0] : l.prevId); if (!p) return null;
      const titre = l.sorte === 'groupe' ? <span><span>{groupeLibelle(db, p) || opNom(p)}</span>{` · ${l.prevIds.length} opérations`}</span> : <span>{opNom(p)}</span>;
      const chips = <>{l.retard ? <Chip tone="warn">{`prévue le ${fmtDate(l.date)}`}</Chip> : <Chip tone="info">aujourd’hui</Chip>}<OperateursChips ids={operateursValides(db, (p.f || {}).operateurs)} vide="non attribuée" /></>;
      return (<JourneeLigne key={l.cle} l={l} titre={titre} detail={l.sorte === 'groupe' ? 'Saisie groupée planifiée' : p.resume || ''} chips={chips}>
        {!lectOps && !lectPrev && !figee ? <Btn size="sm" kind="primary" onClick={() => (l.sorte === 'groupe' ? openGroupe({ form: { prevGid: l.prevGid } }) : openOp(p.type, clone(p.f), null, { prevId: p.id }))} data-journee-action={l.cle}>{l.sorte === 'groupe' ? '✓ Valider le groupe…' : '✓ Valider…'}</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'releve') {
      const e = fermTableauEtatDef(l.etat); const lot = R.lots[l.lotId] || {};
      const detail = !l.dernier ? 'Aucun relevé de densité' : l.dernier.densite != null ? `Dernier relevé le ${fmtDate(l.dernier.date)} : densité ${fmt(l.dernier.densite, 3)}` : `Dernier relevé le ${fmtDate(l.dernier.date)}`;
      return (<JourneeLigne key={l.cle} l={l} titre={<button type="button" className="linkish text-left" onClick={() => showCont(l.contId)} translate="no">{contName(db, l.contId)}</button>} detail={detail}
        chips={<><Chip tone={e.tone}>{e.label}</Chip><button type="button" className="chip" onClick={() => showLot(l.lotId)} translate="no">{lot.code}</button></>}>
        {!lectOps && !figee ? <Btn size="sm" kind="primary" onClick={() => openOp('suivi', { portionId: l.portionId })} data-journee-action={l.cle}>＋ Relevé</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'ouillage') {
      const detail = l.depuis ? `Dernier ouillage ou remplissage le ${fmtDate(l.depuis)} (il y a ${l.jours} jour(s))` : 'Aucun ouillage ni remplissage enregistré';
      return (<JourneeLigne key={l.cle} l={l} titre={<button type="button" className="linkish text-left" onClick={() => showCont(l.contId)} translate="no">{contName(db, l.contId)}</button>} detail={detail}
        chips={<span className="text-xs text-ink2" translate="no">{lotsTexte(l.lotIds)}</span>}>
        {!lectOps && !figee ? <Btn size="sm" kind="primary" onClick={() => openOp('ouillage', { destId: l.contId })} data-journee-action={l.cle}>⤓ Ouiller</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'tache') {
      const x = l.tache; const [tone, et] = ETAT_TACHE[x.etat] || ['', x.etat];
      const lect = x.origine === 'verif' ? lectEq : x.origine === 'maintenance' ? lectHyg && lectEq : lectHyg;
      const faire = () => (x.origine === 'verif' ? setEq(x.equipementId) : x.origine === 'maintenance' ? setMt(x.interventionId ? { id: x.interventionId, cloturer: true } : { preset: { entreeId: x.entreeId || '', type: 'preventive' } }) : openHyg(hygPresetTache(db, x)));
      return (<JourneeLigne key={l.cle} l={l} titre={<span>{x.msg}</span>} detail={x.echeance && x.etat !== 'nonconforme' ? `échéance ${fmtDate(x.echeance)}` : ''}
        chips={<><Chip tone={tone}>{et}</Chip><Chip>{x.origine === 'verif' ? '📏 vérification' : x.origine === 'maintenance' ? '🔧 maintenance' : '🧽 hygiène'}</Chip></>}>
        {!lect ? <Btn size="sm" kind={x.etat === 'nonconforme' ? '' : 'primary'} onClick={faire} data-journee-action={l.cle}>{x.origine === 'verif' ? 'Mettre à jour la vérification' : x.origine === 'maintenance' ? (x.interventionId ? 'Clore la panne' : 'Enregistrer l’intervention') : 'Enregistrer'}</Btn> : null}
      </JourneeLigne>);
    }
    return null;
  };
  const lienSection = (s) => (s.id === 'previsions' ? ['previsions', ''] : s.id === 'releves' ? ['cuverie', 'fermentations'] : s.id === 'ouillages' ? ['cuverie', 'plan'] : [visibles.includes('hygiene') ? 'hygiene' : 'equipements', '']);
  const jourTxt = fmtDate(J.jour || todayISO());
  return (
    <Sheet title="Ma journée" sub={`Aujourd’hui, ${jourTxt}`} onClose={onClose}>
      <div className="space-y-4" data-ma-journee={J.n}>
        <div className="flex flex-wrap items-center gap-2" data-journee-resume="">
          {J.tons.bad ? <Chip tone="bad"><b>{J.tons.bad}</b> urgent(s)</Chip> : null}
          {J.tons.warn ? <Chip tone="warn"><b>{J.tons.warn}</b> en retard</Chip> : null}
          {J.tons.info ? <Chip tone="info"><b>{J.tons.info}</b> à faire</Chip> : null}
          {!J.n && !A.length ? <Chip tone="ok">Rien à faire aujourd’hui</Chip> : null}
          {visibles.includes('params') ? <Btn size="sm" kind="ghost" className="ml-auto" onClick={() => voirModule('params', 'calculs')} data-journee-seuils="">⚙ Seuils</Btn> : null}
        </div>
        {J.sections.map((s) => {
          if (!s.n) return null; const montre = tout[s.id] ? s.lignes : s.lignes.slice(0, JOURNEE_PAR_SECTION); const [m, sub] = lienSection(s);
          return (
            <section key={s.id} data-journee-section={s.id} aria-label={s.label}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h3 className="disp text-lg leading-tight"><span aria-hidden="true">{s.icone} </span><span>{s.label}</span> <span className="num text-ink2">{`(${s.n})`}</span></h3>
                <span className="ml-auto flex flex-wrap gap-1">
                  {s.id === 'releves' && s.n > 1 && !lectOps && !figee ? <Btn size="sm" onClick={() => relevesGroupe(s.lignes)} data-journee-releves="">{`＋ Relevés de ces cuves (${uniq(s.lignes.map((l) => l.contId)).length})`}</Btn> : null}
                  {visibles.includes(m) ? <Btn size="sm" kind="ghost" onClick={() => voirModule(m, sub)} data-journee-module={s.id}>Ouvrir le module ›</Btn> : null}
                </span>
              </div>
              <div className="space-y-2">{montre.map(ligne)}</div>
              {s.n > JOURNEE_PAR_SECTION ? <div className="mt-2"><Btn size="sm" kind="ghost" onClick={() => setTout({ ...tout, [s.id]: !tout[s.id] })} aria-expanded={!!tout[s.id]} data-journee-tout={s.id}>{tout[s.id] ? 'Montrer moins' : `Tout voir (${s.n})`}</Btn></div> : null}
            </section>);
        })}
        {A.length ? <section data-journee-autres="" aria-label="Signalé par les autres modules">
          <h3 className="disp mb-2 text-lg leading-tight">Signalé par les autres modules</h3>
          <div className="menu-modules"><div className="menu-modules-l">{A.map((x) => (<button key={x.id} type="button" className="menu-module" onClick={() => onTab(x.id)} data-a-faire-module={x.id}>
            <span aria-hidden="true">{moduleIcone(x.id)}</span><span className="min-w-0 flex-1 text-left"><span className="block">{moduleNom(x.id)}</span><span className="block text-xs text-ink2">{texte(x.id)}</span></span><span className={`chip chip-${x.tone}`}>{x.n}</span></button>))}</div></div>
        </section> : null}
        {!J.n && !A.length ? <p className="text-sm text-ink2" data-journee-rien="">Rien à faire aujourd’hui : aucune opération prévue, aucun relevé ni ouillage dû, plans d’hygiène et de maintenance à jour.</p> : null}
        {visibles.includes('previsions') ? <div className="menu-modules-l"><button type="button" className="menu-module" onClick={() => onTab('previsions')} data-a-faire-module="previsions"><span aria-hidden="true">{moduleIcone('previsions')}</span><span className="min-w-0 flex-1 text-left">{moduleNom('previsions')}</span></button></div> : null}
      </div>
      {mt ? <MaintInterventionForm id={mt.id} cloturer={mt.cloturer} preset={mt.preset} onClose={() => setMt(null)} /> : null}
      {eq ? <EquipForm id={eq} onClose={() => setEq(null)} /> : null}
    </Sheet>
  );
}

// Paramètres › Calculs œnologiques : seuils du suivi de la cuverie et de « Ma journée » (réglage commun, droit des paramètres)
function SuiviSeuilsCard() {
  const { db } = useApp(); const act = useActFiche(); const lect = useLectureSeule('params'); const S = suiviSeuils(db);
  const [f, setF] = useState(null);
  const ouvrir = () => setF(Object.fromEntries(Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => [k, String(S[k])])));
  const enr = () => { const r = act((d) => suiviSeuilsSet(d, f, null), 'Seuils enregistrés.'); if (r && r.ok) setF(null); };
  const ligne = (k, v) => <div key={k} className="flex items-baseline justify-between gap-2 text-sm" data-seuil={k}><span>{SUIVI_SEUILS_LIBELLES[k]}</span><b className="num">{v}</b></div>;
  return (
    <Sec title="Suivi de la cuverie et « Ma journée »"><div className="card space-y-2 p-4" data-suivi-seuils="">
      <div className="grid gap-x-6 gap-y-1" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>{Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => ligne(k, S[k]))}</div>
      <p className="help">Relevés de fermentation et ouillages dus dans « Ma journée », couleurs des pastilles de suivi du plan et des cartes (ouillage, dernière analyse, remplissage). Communs à toute l’équipe.</p>
      {!lect ? <div className="flex flex-wrap gap-2"><Btn onClick={ouvrir} data-suivi-seuils-modifier="">✎ Modifier les seuils</Btn></div> : null}
      {f ? <FormSheet title="Seuils du suivi" sub="Ma journée et pastilles de suivi" onClose={() => setF(null)} onSave={enr} saveLabel="Enregistrer">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }} data-suivi-seuils-form="">
          {Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => <Field key={k} label={SUIVI_SEUILS_LIBELLES[k]} champ={k} help={`De ${SUIVI_SEUILS_BORNES[k][0]} à ${SUIVI_SEUILS_BORNES[k][1]} (${SUIVI_SEUILS_DEFAUT[k]} par défaut).`}>
            <input className="inp" inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-label={SUIVI_SEUILS_LIBELLES[k]} data-seuil-champ={k} /></Field>)}
        </div>
        <div className="mt-3"><Btn size="sm" kind="ghost" onClick={() => setF(Object.fromEntries(Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => [k, String(SUIVI_SEUILS_DEFAUT[k])])))} data-suivi-seuils-origine="">↺ Valeurs d’origine</Btn></div>
      </FormSheet> : null}
    </div></Sec>
  );
}
