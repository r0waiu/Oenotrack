/* ============ MA JOURNÉE (0.107.0-alpha.1) — fenêtre ouverte par le bouton « Ma journée » ============
   Choix validés : remplace « À faire » (barre du bas au téléphone ; au bureau, entrée sous « ＋ Opération » du menu latéral) ; chaque ligne
   ouvre le bon formulaire prérempli (valider l'opération prévue, relevé de la cuve, ouillage, entrée d'hygiène, intervention de
   maintenance, vérification) et disparaît une fois saisie. Moteur : 16jj-ma-journee.js (maJournee), seuils : 16ji (suiviSeuils). */

const JOURNEE_PAR_SECTION = 8; // lignes montrées par section avant « Tout voir »
const JOURNEE_TON_TEXTE = { bad: 'urgent', warn: 'en retard', info: 'à faire' };

// coche = { on, set } : case « à écarter » de la ligne (0.128.0-alpha.1), absente quand la ligne ne s'écarte pas ou en lecture seule
// onVu (0.178.0-alpha.1) : « 👁 Vu », absent pour une non-conformité ou sans le droit d'écrire
function JourneeLigne({ l, children, titre, detail, chips, coche, onVu }) {
  return (
    <div className="card journee-ligne flex flex-wrap items-center gap-2 p-3" data-journee-ligne={l.cle} data-journee-sorte={l.sorte} data-journee-ton={l.tone}>
      {coche ? <input type="checkbox" className="h-5 w-5 shrink-0" style={{ accentColor: 'var(--accent)' }} checked={coche.on} onChange={(e) => coche.set(e.target.checked)} aria-label="Cocher cette ligne" data-journee-choisir={l.cle} /> : null}
      <span className={cx('journee-point', `journee-${l.tone || 'info'}`)} aria-hidden="true" />
      <span className="min-w-0 flex-1" style={{ flexBasis: 200 }}>
        <span className="block font-semibold">{titre}</span>
        {detail ? <span className="block text-xs text-ink2">{detail}</span> : null}
        {chips ? <span className="mt-1 flex flex-wrap gap-1">{chips}</span> : null}
      </span>
      <span className="sr-only">{JOURNEE_TON_TEXTE[l.tone] || ''}</span>
      {children || onVu ? <span className="flex flex-wrap gap-1">{children}{onVu ? <BoutonVu cle={l.cle} onVu={onVu} /> : null}</span> : null}
    </div>
  );
}

// 0.199.0-alpha.1 (audit n° 2, E-M8) : fûts à ouiller réunis par vin ; un geste par vin, la source proposée est une autre cuve du même lot
function OuillerFutsSheet({ lignes, onClose }) {
  const { db, openOp } = useApp(); const Rj = getR(db, todayISO()); const G = ouillageGroupes(db, Rj, (lignes || []).map((l) => l.contId));
  return (
    <Sheet title="Ouiller ces fûts" sub="Une saisie par vin : le volume qui manque est proposé pour chaque fût." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
      <div className="space-y-2" data-ouiller-groupes={G.length}>
        {G.map((g) => { const src = g.sourceId ? Rj.portions[g.sourceId] : null; return (
          <div key={g.lotId} className="card card-pad flex flex-wrap items-center gap-2" data-ouiller-lot={g.lotId}>
            <span className="min-w-0 flex-1 text-sm">
              <b translate="no">{(Rj.lots[g.lotId] || {}).code}</b>{' '}<span className="text-ink2" translate="no">{g.contIds.map((c) => contName(db, c)).join(', ')}</span>
              <span className="block text-xs text-ink2">{g.manqueL > 0 ? <span>{`Volume qui manque : ${fmtL(g.manqueL)}`}</span> : <span>Fûts pleins d’après les volumes enregistrés : écrivez les volumes ajoutés.</span>}{' · '}{src ? <span><span>Vin proposé :</span>{' '}<span translate="no">{contName(db, src.contenantId)}</span></span> : <span>Vin d’ouillage à choisir</span>}</span>
            </span>
            <Btn size="sm" kind="primary" onClick={() => openOp('ouillage', g.preset)} data-ouiller-ok={g.lotId}>{`⤓ Ouiller (${g.contIds.length})`}</Btn>
          </div>); })}
        {!G.length ? <p className="text-sm text-ink2">Tous les fûts dus sont ouillés.</p> : null}
      </div>
    </Sheet>
  );
}
function MaJourneeSheet({ journee, autres, texte, visibles, onTab, onClose }) {
  const { db, R, openOp, openGroupe, openHyg, showCont, showLot, camp, setTab, toast, openEchFiche, openAnalyse } = useApp();
  const [tout, setTout] = useState({}); const [mt, setMt] = useState(null); const [eq, setEq] = useState(null);
  // 0.128.0-alpha.1 : lignes cochées pour être écartées (clés), fenêtre de confirmation avec la raison
  const [sel, setSel] = useState([]); const [ecarter, setEcarter] = useState(false);
  const lectOps = useLectureSeule('ops'); const lectPrev = useLectureSeule('previsions'); const lectHyg = useLectureSeule('hygiene'); const lectEq = useLectureSeule('equipements');
  // 0.178.0-alpha.1 : « Vu », écartés et vus, filtre par lieu, impression, rubriques nouvelles (échantillons, résultats, stock d'hygiène, NSF)
  const droit = useJourneeDroit(); const lectAna = useLectureSeule('analyses'); const vu = useJourneeVu({ visibles }); const [ecarts, setEcarts] = useState(false); const [imp, setImp] = useState(false); const [lieu, setLieu0] = useState(() => journeePrefLire().lieu); const setLieu = (v) => { setLieu0(v); journeePrefEcrire({ lieu: v }); }; // 0.196.0-alpha.1 : lieu retenu sur l'appareil
  const [autre, setAutre] = useState(null); const [ouiller, setOuiller] = useState(null);
  const J0 = journee || { sections: [], n: 0, tons: {} }; const lieuxDe = useMemo(() => new Map(J0.sections.flatMap((s) => s.lignes).map((l) => [l.cle, journeeLieux(db, R, l)])), [journee, db, R]);
  const lieuOpts = useMemo(() => journeeLieuxOptions(db, [...lieuxDe.values()].flat()), [lieuxDe, db]); const lieuOk = lieuOpts.some((o) => o.value === lieu) ? lieu : '';
  const J = useMemo(() => { if (!lieuOk) return J0; const sections = J0.sections.map((s) => { const L = s.lignes.filter((l) => (lieuxDe.get(l.cle) || []).includes(lieuOk)); return { ...s, lignes: L, n: L.length }; }); const tons = { bad: 0, warn: 0, info: 0 }; sections.forEach((s) => s.lignes.forEach((l) => { if (l.tone in tons) tons[l.tone] += 1; })); return { ...J0, sections, tons, n: sections.reduce((a, s) => a + s.n, 0) }; }, [journee, lieuxDe, lieuOk]);
  const nEcarts = useMemo(() => journeeEcartsListe(db, todayISO()).length, [db]);
  const coupes = useMemo(() => journeeRappelsCoupes(db, R, { voir: (m) => visibles.includes(m) }), [db, R, visibles.join(' ')]); // 0.203.0-alpha.1 (L6b-09)
  const A = journeeAutres(autres); const figee = camp.figee;
  const voirModule = (m, sub) => { onClose(); setTab(m, sub); };
  // une ligne s'écarte ou se marque « vu » avec le droit d'écrire dans son module (0.178.0-alpha.1 : aussi les vérifications périodiques)
  const ecartable = (l) => journeeEcartable(l) && droit(l.cle); const vuDe = (l) => (journeeVoyable(l) && droit(l.cle) ? vu : null);
  const toutes = J.sections.flatMap((s) => s.lignes); const selL = toutes.filter((l) => sel.includes(l.cle) && ecartable(l));
  const cocheDe = (l) => (ecartable(l) ? { on: sel.includes(l.cle), set: (v) => setSel((S) => (v ? uniq([...S, l.cle]) : S.filter((k) => k !== l.cle))) } : null);
  const prev = (id) => (db.previsions || []).find((p) => p && p.id === id);
  const lotsTexte = (ids) => (ids || []).map((id) => (R.lots[id] || {}).code).filter(Boolean).join(', ');
  const relevesGroupe = (L) => { const ids = uniq(L.map((l) => l.contId)); const r = opMultiPreset(getR(db, todayISO()), ids); if (!r.preset.portionId) { toast('Ces cuves sont vides à cette date.', 'bad'); return; } openOp('suivi', r.preset); };
  // 0.199.0-alpha.1 (audit n° 2, E-M8) : tous les fûts dus en une saisie, par vin
  const ouillerGroupe = (L) => { const G = ouillageGroupes(db, getR(db, todayISO()), L.map((l) => l.contId)); if (!G.length) { toast('Ces contenants sont vides à cette date.', 'bad'); return; } if (G.length === 1) openOp('ouillage', G[0].preset); else setOuiller(G.map((g) => g.lotId)); };
  const ligne = (l) => {
    if (l.sorte === 'prevision' || l.sorte === 'groupe') {
      const p = prev(l.sorte === 'groupe' ? l.prevIds[0] : l.prevId); if (!p) return null;
      const titre = l.sorte === 'groupe' ? <span><span>{groupeLibelle(db, p) || opNom(p)}</span>{` · ${l.prevIds.length} opérations`}</span> : <span>{opNom(p)}</span>;
      const chips = <>{l.retard ? <Chip tone="warn">{`prévue le ${fmtDate(l.date)}`}</Chip> : <Chip tone="info">aujourd’hui</Chip>}<OperateursChips ids={operateursValides(db, (p.f || {}).operateurs)} vide="non attribuée" /></>;
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={titre} detail={l.sorte === 'groupe' ? 'Saisie groupée planifiée' : p.resume ? <PrevResume p={p} /> : ''} chips={chips}>
        {!lectOps && !lectPrev && !figee ? <Btn size="sm" kind="primary" onClick={() => (l.sorte === 'groupe' ? openGroupe({ form: { prevGid: l.prevGid } }) : openOp(p.type, clone(p.f), null, { prevId: p.id }))} data-journee-action={l.cle}>{l.sorte === 'groupe' ? '✓ Valider le groupe…' : '✓ Valider…'}</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'releve') {
      const e = fermTableauEtatDef(l.etat); const lot = R.lots[l.lotId] || {};
      const detail = !l.dernier ? 'Aucun relevé de densité' : l.dernier.densite != null ? `Dernier relevé le ${fmtDate(l.dernier.date)} : densité ${fmt(l.dernier.densite, 3)}` : `Dernier relevé le ${fmtDate(l.dernier.date)}`;
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={<button type="button" className="linkish text-left" onClick={() => showCont(l.contId)} translate="no">{contName(db, l.contId)}</button>} detail={detail}
        chips={<><Chip tone={e.tone}>{e.label}</Chip><button type="button" className="chip" onClick={() => showLot(l.lotId)} translate="no">{lot.code}</button></>}>
        {!lectOps && !figee ? <Btn size="sm" kind="primary" onClick={() => openOp('suivi', { portionId: l.portionId })} data-journee-action={l.cle}>＋ Relevé</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'ouillage') {
      const detail = l.depuis ? `Dernier ouillage ou remplissage le ${fmtDate(l.depuis)} (il y a ${l.jours} jour(s))` : 'Aucun ouillage ni remplissage enregistré';
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={<button type="button" className="linkish text-left" onClick={() => showCont(l.contId)} translate="no">{contName(db, l.contId)}</button>} detail={detail}
        chips={<span className="text-xs text-ink2" translate="no">{lotsTexte(l.lotIds)}</span>}>
        {!lectOps && !figee ? <Btn size="sm" kind="primary" onClick={() => openOp('ouillage', { destId: l.contId })} data-journee-action={l.cle}>⤓ Ouiller</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'tache') {
      const x = l.tache; const [tone, et] = ETAT_TACHE[x.etat] || ['', x.etat];
      const lect = x.origine === 'verif' ? lectEq : x.origine === 'maintenance' ? lectHyg && lectEq : lectHyg;
      const faire = () => (x.origine === 'verif' ? setEq(x.equipementId) : x.origine === 'maintenance' ? setMt(maintTacheOuvrir(db, x)) : openHyg(hygPresetTache(db, x)));
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={<span>{x.msg}</span>} detail={x.echeance && x.etat !== 'nonconforme' ? `échéance ${fmtDate(x.echeance)}` : ''}
        chips={<><Chip tone={tone}>{et}</Chip><Chip>{x.origine === 'verif' ? '📏 vérification' : x.origine === 'maintenance' ? '🔧 maintenance' : '🧽 hygiène'}</Chip></>}>
        {!lect ? <Btn size="sm" kind={x.etat === 'nonconforme' ? '' : 'primary'} onClick={faire} data-journee-action={l.cle}>{x.origine === 'verif' ? 'Mettre à jour la vérification' : x.origine === 'maintenance' ? maintTacheLibelle(x) : 'Enregistrer'}</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'echantillon' || l.sorte === 'resultat') {
      const t = journeeTextes(db, R, l);
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={<button type="button" className="linkish text-left" onClick={() => openEchFiche(l.echId)} translate="no">{t.titre}</button>} detail={<JourneeDetail L={t.detail} />}>
        {lectAna || figee ? null : l.sorte === 'echantillon' ? <Btn size="sm" kind="primary" onClick={() => setAutre({ k: 'envoi', ids: [l.echId] })} data-journee-action={l.cle}>📤 Marquer envoyé</Btn>
          : <Btn size="sm" kind="primary" onClick={() => openAnalyse({ echantillonId: l.echId })} data-journee-action={l.cle}>＋ Saisir les résultats</Btn>}
      </JourneeLigne>);
    }
    if (l.sorte === 'retour') { // 0.199.0-alpha.1 : fût ou matériel prêté dont la date de retour est arrivée
      const t = journeeTextes(db, R, l);
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={<span translate="no">{t.titre}</span>} detail={<JourneeDetail L={t.detail} />}>
        {droit(l.cle) ? <Btn size="sm" kind="primary" onClick={() => setAutre({ k: 'retour', id: l.pretId })} data-journee-action={l.cle}>✓ Rendu</Btn> : null}
      </JourneeLigne>);
    }
    if (l.sorte === 'stock' || l.sorte === 'nsf') {
      const t = journeeTextes(db, R, l); const lect = l.sorte === 'stock' ? lectHyg : lectHyg && lectEq; const seul = l.perimes && l.perimes.length && !l.negatif && !l.bas;
      return (<JourneeLigne key={l.cle} l={l} coche={cocheDe(l)} onVu={vuDe(l)} titre={<span translate="no">{t.titre}</span>} detail={<JourneeDetail L={t.detail} />}>
        {lect ? null : l.sorte === 'nsf' ? <Btn size="sm" kind="primary" onClick={() => setAutre({ k: 'nsf', id: l.produitId })} data-journee-action={l.cle}>Ouvrir la fiche</Btn>
          : <Btn size="sm" kind="primary" onClick={() => setAutre({ k: l.negatif ? 'regul' : seul ? 'sortie' : 'reception', id: l.produitId })} data-journee-action={l.cle}>{l.negatif ? '📋 Compter' : seul ? 'Sortir le lot périmé' : '＋ Réception'}</Btn>}
      </JourneeLigne>);
    }
    return null;
  };
  const lienSection = (s) => (s.id === 'previsions' ? ['previsions', ''] : s.id === 'releves' ? ['cuverie', 'fermentations'] : s.id === 'ouillages' ? ['cuverie', 'plan'] : s.id === 'echantillons' || s.id === 'resultats' ? ['analyses', 'echantillons'] : s.id === 'stock' ? ['hygiene', 'produits'] : s.id === 'retours' ? ['cuverie', 'plan'] : [visibles.includes('hygiene') ? 'hygiene' : 'equipements', '']);
  const jourTxt = fmtDate(J.jour || todayISO());
  return (
    <Sheet title="Ma journée" sub={`Aujourd’hui, ${jourTxt}`} onClose={onClose}>
      <div className="space-y-4" data-ma-journee={J.n}>
        {coupes && (coupes.tous || coupes.n || !J.n) ? <div data-journee-coupes={coupes.n} data-journee-coupes-tous={coupes.tous ? 'oui' : 'non'}><Notice tone="warn" title={coupes.tous ? 'Tous les rappels sont coupés' : 'Des rappels sont coupés'}>
          <span>{coupes.tous ? 'Cette page ne rappelle plus rien : ce réglage vaut pour toute l’équipe.' : 'Une partie du travail n’est pas rappelée ici : ce réglage vaut pour toute l’équipe.'}</span>{' '}
          {coupes.n ? <span>{`Lignes qui attendent sans être montrées : ${coupes.n}.`}</span> : <span>Aucune ligne n’attend dans ces rubriques aujourd’hui.</span>}{' '}
          {visibles.includes('params') ? <Btn size="sm" onClick={() => voirModule('params', 'calculs')} data-journee-coupes-seuils="">⚙ Revoir les rappels</Btn> : null}
        </Notice></div> : null}
        <div className="flex flex-wrap items-center gap-2" data-journee-resume="">
          {J.tons.bad ? <Chip tone="bad"><b>{J.tons.bad}</b> urgent(s)</Chip> : null}
          {J.tons.warn ? <Chip tone="warn"><b>{J.tons.warn}</b> en retard</Chip> : null}
          {J.tons.info ? <Chip tone="info"><b>{J.tons.info}</b> à faire</Chip> : null}
          {!J.n && !A.length ? (coupes ? <Chip>Rien dans les rappels actifs</Chip> : <Chip tone="ok">Rien à faire aujourd’hui</Chip>) : null}
          <JourneeLieuFiltre options={lieuOpts} value={lieuOk} onChange={(v) => { setLieu(v); setSel([]); }} />
          {J.n ? <Btn size="sm" className="ml-auto" onClick={() => setImp(true)} data-journee-imprimer="">🖨 Imprimer</Btn> : null}
          {nEcarts ? <Btn size="sm" kind="ghost" className={J.n ? '' : 'ml-auto'} onClick={() => setEcarts(true)} data-journee-ecarts-ouvrir="">{`Écartés et vus (${nEcarts})`}</Btn> : null}
          {visibles.includes('params') ? <Btn size="sm" kind="ghost" className={J.n || nEcarts ? '' : 'ml-auto'} onClick={() => voirModule('params', 'calculs')} data-journee-seuils="">⚙ Seuils</Btn> : null}
        </div>
        {J.sections.map((s) => {
          if (!s.n) return null; const montre = tout[s.id] ? s.lignes : s.lignes.slice(0, JOURNEE_PAR_SECTION); const [m, sub] = lienSection(s);
          return (
            <section key={s.id} data-journee-section={s.id} aria-label={s.label}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h3 className="disp text-lg leading-tight"><span aria-hidden="true">{s.icone} </span><span>{s.label}</span> <span className="num text-ink2">{`(${s.n})`}</span></h3>
                <span className="ml-auto flex flex-wrap gap-1">
                  {s.id === 'echantillons' && s.n > 1 && !lectAna && !figee ? <Btn size="sm" onClick={() => setAutre({ k: 'envoi', ids: s.lignes.map((l) => l.echId) })} data-journee-envoi="">{`📤 Envoyer ensemble (${s.n})`}</Btn> : null}
                  {s.id === 'releves' && s.n > 1 && !lectOps && !figee ? <Btn size="sm" onClick={() => relevesGroupe(s.lignes)} data-journee-releves="">{`＋ Relevés de ces cuves (${uniq(s.lignes.map((l) => l.contId)).length})`}</Btn> : null}
                  {s.id === 'ouillages' && s.n > 1 && !lectOps && !figee ? <Btn size="sm" onClick={() => ouillerGroupe(s.lignes)} data-journee-ouiller="">{`⤓ Ouiller ces fûts (${s.n})`}</Btn> : null}
                  {(() => { const E = s.lignes.filter(ecartable); if (!E.length) return null; const tous = E.every((l) => sel.includes(l.cle));
                    return <Btn size="sm" kind="ghost" onClick={() => setSel((S) => (tous ? S.filter((k) => !E.some((l) => l.cle === k)) : uniq([...S, ...E.map((l) => l.cle)])))} aria-pressed={tous} data-journee-tout-choisir={s.id}>{tous ? 'Tout décocher' : `Tout cocher (${E.length})`}</Btn>; })()}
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
        {(() => { const off = JOURNEE_RAPPELS.filter((k) => suiviRappels(db)[k] === false); return off.length ? <p className="text-xs text-ink2" data-journee-rappels-off={off.join(' ')}><span>Rappels désactivés dans les seuils :</span>{' '}{off.map((k, i) => <span key={k}>{i ? ', ' : ''}<span>{JOURNEE_RAPPELS_LIBELLES[k]}</span></span>)}<span>.</span></p> : null; })()}
        {!J.n && !A.length && !coupes ? <p className="text-sm text-ink2" data-journee-rien="">Rien à faire aujourd’hui : aucune opération prévue, aucun relevé ni ouillage dû, plans d’hygiène et de maintenance à jour.</p> : null}
        {visibles.includes('previsions') ? <div className="menu-modules-l"><button type="button" className="menu-module" onClick={() => onTab('previsions')} data-a-faire-module="previsions"><span aria-hidden="true">{moduleIcone('previsions')}</span><span className="min-w-0 flex-1 text-left">{moduleNom('previsions')}</span></button></div> : null}
      </div>
      {selL.length ? <div className="journee-selbar no-print" role="region" aria-label="Lignes cochées" data-journee-selbar={selL.length}>
        <b><span className="num">{selL.length}</span> <span>ligne(s) cochée(s)</span></b>
        <span className="ml-auto flex flex-wrap gap-1"><Btn size="sm" kind="ghost" onClick={() => setSel([])} data-journee-decocher="">Tout décocher</Btn>{selL.some(journeeVoyable) ? <Btn size="sm" onClick={() => { const r = vu(selL.map((l) => l.cle)); if (r && r.ok) setSel([]); }} data-journee-vu-sel="">{`👁 Vu (${selL.filter(journeeVoyable).length})`}</Btn> : null}<Btn size="sm" kind="primary" onClick={() => setEcarter(true)} data-journee-ecarter="">{`Écarter la sélection (${selL.length})…`}</Btn></span>
      </div> : null}
      {ecarter && selL.length ? <JourneeEcarterSheet lignes={selL} jour={J.jour || todayISO()} visibles={visibles} onClose={() => setEcarter(false)} onFait={(n) => { setEcarter(false); setSel([]); toast(`${n} ligne(s) écartée(s) de « Ma journée ».`); }} /> : null}
      {ouiller ? <OuillerFutsSheet lignes={J.sections.filter((s) => s.id === 'ouillages').flatMap((s) => s.lignes)} onClose={() => setOuiller(null)} /> : null}
      {ecarts ? <JourneeEcartsSheet onClose={() => setEcarts(false)} /> : null}
      {imp ? <JourneeImprimerSheet sections={J.sections} jour={J.jour || todayISO()} lieu={lieuOk ? (lieuOpts.find((o) => o.value === lieuOk) || {}).label : ''} onClose={() => setImp(false)} /> : null}
      {autre && autre.k === 'envoi' ? <EchEnvoiSheet ids={autre.ids} onClose={() => setAutre(null)} /> : null}
      {autre && autre.k === 'nsf' ? <MaintProduitFicheSeule id={autre.id} onClose={() => setAutre(null)} /> : null}
      {autre && autre.k === 'reception' ? <HygReceptionSheet produitId={autre.id} onClose={() => setAutre(null)} /> : null}
      {autre && (autre.k === 'sortie' || autre.k === 'regul') ? <HygMouvForm produitId={autre.id} type={autre.k} onClose={() => setAutre(null)} /> : null}
      {autre && autre.k === 'retour' ? <MpRendreSheet id={autre.id} onClose={() => setAutre(null)} /> : null}
      <MaintDialogue mt={mt} onClose={() => setMt(null)} />
      {eq ? <EquipForm id={eq} onClose={() => setEq(null)} /> : null}
    </Sheet>
  );
}

// 0.128.0-alpha.1 — écarter les lignes cochées : ce qu'elles deviennent, raison proposée et modifiable (gardée avec la date et la personne)
function JourneeEcarterSheet({ lignes, jour, visibles, onClose, onFait }) {
  // raison proposée dans la langue de l'interface (elle est gardée telle que validée)
  const { uid, moi } = useApp(); const act = useActFiche(); const [motif, setMotif] = useState(() => traduireAffiche(JOURNEE_MOTIF_DEFAUT)); const b = journeeEcartBilan(lignes);
  const enr = () => { const r = act((d) => journeeEcarter(d, lignes.map((l) => l.cle), { motif, par: uid || moi || '', jour, voir: (m) => visibles.includes(m) }), null); if (r && r.ok) { onFait(r.n); } };
  return (
    <FormSheet title={`Écarter ${b.n} ligne(s) de « Ma journée »`} sub="Rien n’est supprimé : chaque ligne garde sa trace." onClose={onClose} onSave={enr} saveLabel="Écarter ces lignes">
      <ul className="list-disc space-y-1 pl-5 text-sm" data-journee-ecart-bilan="">
        {b.taches ? <li data-journee-ecart="taches"><b className="num">{b.taches}</b> <span>tâche(s) d’hygiène ou de maintenance : clôturées avec cette raison ; elles restent dans Hygiène › « Tâches clôturées ».</span></li> : null}
        {b.previsions ? <li data-journee-ecart="previsions"><b className="num">{b.previsions}</b> <span>opération(s) à réaliser : annulées ; elles restent dans « À réaliser & fiches », filtre « Annulées », et peuvent être rétablies.</span></li> : null}
        {b.releves ? <li data-journee-ecart="releves"><b className="num">{b.releves}</b> <span>relevé(s) de fermentation : la ligne revient quand le relevé suivant est dû.</span></li> : null}
        {b.ouillages ? <li data-journee-ecart="ouillages"><b className="num">{b.ouillages}</b> <span>ouillage(s) : la ligne revient quand l’ouillage suivant est dû.</span></li> : null}
        {b.autres ? <li data-journee-ecart="autres"><b className="num">{b.autres}</b> <span>échantillon(s), stock, certificat(s) ou vérification(s) : la ligne revient quand son échéance ou son état change.</span></li> : null}
      </ul>
      <Field label="Raison" champ="motif" help="Gardée avec la date et votre nom. Modifiez-la si ces lignes sont écartées pour une autre raison."><TI value={motif} onChange={setMotif} aria-label="Raison" data-journee-ecart-motif="" /></Field>
      {b.releves || b.ouillages ? <p className="help">Pour ne plus être rappelé du tout : Paramètres › Calculs œnologiques › seuils du suivi, « Rappels de « Ma journée » ».</p> : null}
    </FormSheet>
  );
}

// Paramètres › Calculs œnologiques : seuils du suivi de la cuverie et de « Ma journée » (réglage commun, droit des paramètres)
function SuiviSeuilsCard() {
  const { db } = useApp(); const act = useActFiche(); const lect = useLectureSeule('params'); const S = suiviSeuils(db);
  const [f, setF] = useState(null);
  const RP = suiviRappels(db); // 0.128.0-alpha.1 : rappels de « Ma journée » désactivables
  const ouvrir = () => setF({ ...Object.fromEntries(Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => [k, String(S[k])])), rappels: { ...RP } });
  const enr = () => { const r = act((d) => suiviSeuilsSet(d, f, null), 'Seuils enregistrés.'); if (r && r.ok) setF(null); };
  const ligne = (k, v) => <div key={k} className="flex items-baseline justify-between gap-2 text-sm" data-seuil={k}><span>{SUIVI_SEUILS_LIBELLES[k]}</span><b className="num">{v}</b></div>;
  return (
    <Sec title="Suivi de la cuverie et « Ma journée »"><div className="card space-y-2 p-4" data-suivi-seuils="">
      <div className="grid gap-x-6 gap-y-1" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>{Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => ligne(k, S[k]))}</div>
      <div className="flex flex-wrap items-center gap-2 text-sm" data-rappels=""><span>Rappels de « Ma journée » :</span>{JOURNEE_RAPPELS.map((k) => <span key={k} data-rappel={k} data-rappel-actif={RP[k] ? 'oui' : 'non'}><Chip tone={RP[k] ? 'ok' : ''}><span>{JOURNEE_RAPPELS_LIBELLES[k]}</span>{RP[k] ? null : <span> : désactivé</span>}</Chip></span>)}</div>
      <p className="help">Relevés de fermentation et ouillages dus dans « Ma journée », couleurs des pastilles de suivi du plan et des cartes (ouillage, dernière analyse, remplissage). Communs à toute l’équipe.</p>
      {!lect ? <div className="flex flex-wrap gap-2"><Btn onClick={ouvrir} data-suivi-seuils-modifier="">✎ Modifier les seuils</Btn></div> : null}
      {f ? <FormSheet title="Seuils du suivi" sub="Ma journée et pastilles de suivi" onClose={() => setF(null)} onSave={enr} saveLabel="Enregistrer">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }} data-suivi-seuils-form="">
          {Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => <Field key={k} label={SUIVI_SEUILS_LIBELLES[k]} champ={k} help={`De ${SUIVI_SEUILS_BORNES[k][0]} à ${SUIVI_SEUILS_BORNES[k][1]} (${SUIVI_SEUILS_DEFAUT[k]} par défaut).`}>
            <input className="inp" inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-label={SUIVI_SEUILS_LIBELLES[k]} data-seuil-champ={k} /></Field>)}
        </div>
        <Group label="Rappels de « Ma journée »">
          <div className="grid gap-2" data-rappels-form="">{JOURNEE_RAPPELS.map((k) => <span key={k} data-rappel-champ={k}><Check checked={(f.rappels || {})[k] !== false} onChange={(v) => setF({ ...f, rappels: { ...(f.rappels || {}), [k]: v } })} label={JOURNEE_RAPPELS_LIBELLES[k]} /></span>)}</div>
          <p className="help mt-1">Une rubrique décochée n’est plus rappelée dans « Ma journée », pour toute l’équipe ; elle reste dans son module (« À réaliser & fiches », Fermentations, Hygiène).</p>
        </Group>
        <div className="mt-3"><Btn size="sm" kind="ghost" onClick={() => setF({ ...Object.fromEntries(Object.keys(SUIVI_SEUILS_DEFAUT).map((k) => [k, String(SUIVI_SEUILS_DEFAUT[k])])), rappels: f.rappels })} data-suivi-seuils-origine="">↺ Valeurs d’origine</Btn></div>
      </FormSheet> : null}
    </div></Sec>
  );
}
