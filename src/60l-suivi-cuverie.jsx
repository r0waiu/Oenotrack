/* ============ SUIVI DE LA CUVERIE (0.106.0-alpha.1) — étude des concurrents, lot A ============
   - Cuverie › « 🌡 Fermentations » : tableau de bord de toutes les cuves en fermentation alcoolique (moteur fermTableau, 16ji) ;
   - thème de suivi du plan et des cartes (pastille par contenant : remplissage, ouillage, fermentation, hygiène, dernière analyse,
     volume réservé) — choix gardé sur cet appareil (oenotrack-cuverie-suivi), jamais dans la base. */

const CUVERIE_SUIVI_KEY = 'oenotrack-cuverie-suivi';
const cuverieSuiviLu = () => { try { return suiviThemeNorm(window.localStorage.getItem(CUVERIE_SUIVI_KEY) || ''); } catch (e) { return ''; } };
function useSuiviTheme() {
  const [th, setTh] = useState(cuverieSuiviLu);
  const choisir = (v) => { const x = suiviThemeNorm(v); setTh(x); try { if (x) window.localStorage.setItem(CUVERIE_SUIVI_KEY, x); else window.localStorage.removeItem(CUVERIE_SUIVI_KEY); } catch (e) { /* stockage indisponible */ } };
  return [th, choisir];
}
// choix du thème (dans « 🎨 Affichage et légende »)
function SuiviChoix({ theme, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm"><span className="lbl mb-0">Suivi</span>
      <ListeSelect className="inp" style={{ width: 'auto' }} value={theme} onChange={(e) => onChange(e.target.value)} aria-label="Pastille de suivi des contenants" data-suivi-choix="">
        <option value="">Aucune pastille</option>{SUIVI_THEMES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
      </ListeSelect>
    </label>
  );
}
// légende du thème : une pastille par classe, avec le nombre de contenants
function SuiviLegende({ suivi }) {
  if (!suivi || !suivi.theme) return null; const def = suiviThemeDef(suivi.theme);
  return (
    <div className="legend mb-3" data-suivi-legende={suivi.theme}>
      <span className="font-semibold text-ink"><span>Suivi</span> · <span>{def ? def.label : ''}</span></span>
      {suivi.classes.map((c) => <span key={c.id} data-suivi-classe={c.id}><span className={cx('chip', c.tone && `chip-${c.tone}`)}><span className="num">{c.n}</span></span> {c.label}</span>)}
      {suivi.theme === 'hygiene' && !suivi.classes.some((c) => c.n) ? <span>plan de nettoyage désactivé</span> : null}
    </div>
  );
}
// pastille d'un contenant (plan et cartes)
function SuiviPastille({ suivi, contId, plan }) {
  const x = suivi && suivi.theme ? suivi.par[contId] : null; if (!x) return null;
  const c = suivi.classes.find((k) => k.id === x.cls) || { label: x.cls, tone: '' };
  return <span className={cx('chip', c.tone && `chip-${c.tone}`, plan ? 'psuivi' : 'csuivi')} data-suivi={x.cls} title={c.label} aria-label={c.label}><span translate="no">{x.texte || '●'}</span></span>;
}

/* ---------- tableau de bord des fermentations ---------- */
function FermTrace({ pts }) {
  const W = 120; const H = 32; const p = fermTableauTrace(pts, W, H);
  if (!p) return <span className="text-xs text-ink2">pas de courbe</span>;
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="ferm-trace" role="img" aria-label="Densité des derniers jours"><polyline points={p} fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
}
function FermentationsVue({ onGroupe }) {
  const { db, R, showCont, showLot, openOp, camp, setTab, uid } = useApp(); const lect = useLectureSeule('ops');
  const F = useMemo(() => fermTableauSites(db, fermTableau(db, R, todayISO()), uid), [db, R, uid]); // 0.201.0-alpha.1 : sans les sites masqués de la personne
  const [tout, setTout] = useState(false);
  const vues = tout || !F.aSurveiller ? F.lignes : F.lignes.filter((l) => l.surveiller);
  const reg = fermReglages(db);
  if (!F.n) return <Empty><span>Aucune cuve en fermentation alcoolique pour l’instant.</span> <span className="text-ink2">Les lots au stade « En FA » (ou à un stade de fermentation) apparaissent ici avec leur courbe.</span></Empty>;
  const releves = () => onGroupe && onGroupe(fermTableauContenants(vues));
  return (
    <div data-fermentations={F.n}>
      <div className="mb-4 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label="Cuves en fermentation" value={F.n} sub="lots au stade de fermentation" />
        <Kpi label="À surveiller" value={F.aSurveiller} tone={F.aSurveiller ? 'warn' : 'ok'} sub={F.aSurveiller ? 'lentes, arrêtées ou sans relevé récent' : 'aucune'} />
        <Kpi label="Arrêtées ?" value={F.comptes.arretee || 0} tone={F.comptes.arretee ? 'bad' : 'ok'} sub={`baisse de ${fmt(reg.arret * 1000, 2)} point(s) par jour ou moins`} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {F.aSurveiller ? <div className="flex gap-1" role="group" aria-label="Cuves montrées">
          <button type="button" className={cx('btn btn-sm', !tout && 'btn-primary')} aria-pressed={!tout} onClick={() => setTout(false)} data-ferm-filtre="surveiller">À surveiller ({F.aSurveiller})</button>
          <button type="button" className={cx('btn btn-sm', tout && 'btn-primary')} aria-pressed={tout} onClick={() => setTout(true)} data-ferm-filtre="tout">Toutes ({F.n})</button>
        </div> : null}
        <div className="ml-auto flex flex-wrap gap-2">
          {!lect && !camp.figee && onGroupe ? <Btn kind="primary" onClick={releves} data-ferm-releves="">＋ Relevés de ces cuves ({fermTableauContenants(vues).length})</Btn> : null}
          <Btn kind="ghost" onClick={() => setTab('params', 'calculs')} data-ferm-reglages="">⚙ Seuils d’alerte</Btn>
        </div>
      </div>
      <div className="ferm-grille">{vues.map((l) => {
        const e = fermTableauEtatDef(l.etat); const lot = R.lots[l.lotId] || {};
        return (
          <div key={l.cle} className="card ferm-carte" data-ferm-ligne={l.contId} data-ferm-etat={l.etat}>
            <div className="flex items-start gap-2">
              <button type="button" className="linkish min-w-0 text-left" onClick={() => showCont(l.contId)} data-ferm-cuve={l.contId}><b className="disp text-lg leading-tight" translate="no">{contName(db, l.contId)}</b></button>
              <span className="ml-auto"><Chip tone={e.tone}>{e.label}</Chip></span>
            </div>
            <div className="text-xs text-ink2"><button type="button" className="linkish" onClick={() => showLot(l.lotId)} translate="no">{lot.code}</button> · <span className="num">{fmtL(l.volL)}</span> · <StadeChip id={l.stade} compact /></div>
            <div className="mt-2 flex items-end gap-3">
              <FermTrace pts={l.pts} />
              <div className="min-w-0 text-sm">
                {l.dernier && l.dernier.densite != null ? <div><span className="num font-semibold">{fmt(l.dernier.densite, 3)}</span>{l.temp ? <span className="num text-ink2"> · {fmt(l.temp.valeur, 1)} °C</span> : null}</div> : <div className="text-ink2">aucune densité relevée</div>}
                {l.age != null ? <div className={cx('text-xs', l.age > reg.recent ? 'text-warn' : 'text-ink2')} data-ferm-age={l.age}>{l.age === 0 ? 'relevé aujourd’hui' : `relevé il y a ${l.age} jour(s)`}</div> : null}
                {l.vitesse != null ? <div className="text-xs text-ink2"><span>baisse de </span><span className="num">{pts1000(l.vitesse)}</span><span> point(s) par jour</span></div> : null}
              </div>
            </div>
            {!lect && !camp.figee ? <div className="mt-2"><Btn size="sm" onClick={() => openOp('suivi', { portionId: l.portionId })} data-ferm-releve={l.contId}>＋ Relevé densité / T°</Btn></div> : null}
          </div>
        );
      })}</div>
    </div>
  );
}
