/* ============ MISE EN PAGE DE L'IMPRESSION D'UN PLAN (0.101.0-alpha.1) : panneau, mesure, aperçu, sorties ============
   Un même panneau pour le plan de vinification, le plan de nettoyage et le plan de maintenance (moteur : 16cba-impression-plans.js) :
   papier (A4, A3, affiche en plusieurs A4), sens, « tenir sur n feuilles » ou taille du texte, jeu de couleurs et couleur d'accent.
   Le rapport de l'aperçu est mis à la largeur de la feuille divisée par la taille du texte ; le PDF et l'impression le ramènent à la
   feuille : la taille choisie est donc celle du papier. Qui peut modifier le plan enregistre le réglage pour l'équipe ; les autres
   ajustent pour une impression. */
// mesure du rapport (déjà affiché) pour un réglage : taille retenue, nombre de feuilles, disposition d'une affiche, coupes de l'aperçu
function impMesurer(el, reglage, orientationForme) {
  // deux mises en forme à satisfaire : celle du PDF (classe pdf-mode : Arial) et celle de l'impression directe (polices de l'écran)
  const r = impReglageNorm(reglage); el.style.zoom = '1'; const pdf = (oui) => el.classList.toggle('pdf-mode', oui);
  el.classList.add('imp-mesure'); // les barres de réglage des tableaux (jamais imprimées) ne comptent pas
  const poser = (lpx) => { el.style.width = `${Math.max(120, lpx)}px`; return el.getBoundingClientRect(); };
  let out; pdf(true);
  try {
    if (r.format !== 'affiche') {
      const P = impPapier(r, orientationForme); const lp = P.utile[0] * IMP_PX_MM; const hp = P.utile[1] * IMP_PX_MM;
      // feuilles à la taille z ; marge = part de la hauteur gardée libre (l'impression directe coupe parfois plus tôt que le PDF)
      const feuilles = (z, marge) => { const R = poser(lp / z); const s = lp / R.width; return { n: pdfCuts(el, R, (hp * (1 - (marge || 0))) / s, R.height).length - 1, s, l: R.width, h: R.height }; };
      let z = impTailleDemandee(r); let tient = true;
      if (z == null) {
        const a = impAjuster((x) => feuilles(x, 0.03).n <= r.feuilles, IMP_Z_MIN, IMP_Z_MAX); z = a.z; tient = a.tient;
        if (tient) { pdf(false); for (let i = 0; i < 10 && z > IMP_Z_MIN && feuilles(z, 0.03).n > r.feuilles; i += 1) z = Math.max(IMP_Z_MIN, Math.floor(z * 97) / 100); pdf(true); }
      }
      const m = feuilles(z, 0);
      out = { z, echelle: m.s, pages: m.n, tient, format: P.format, orientation: P.orientation, papier: P, largeurPx: lp / z, l: m.l, h: m.h, pagePx: hp / m.s };
    } else {
      const zd = impTailleDemandee(r); const G = impAfficheGrilles(r.affiche, r.orientation, r.affichePapier);
      G.forEach((g) => {
        const lp = g.poster[0] * IMP_PX_MM; const hp = g.poster[1] * IMP_PX_MM;
        const a = impAjuster((x) => { const R = poser(lp / x); return R.height * (lp / R.width) <= hp + 0.5; }, IMP_Z_MIN, zd != null ? zd : IMP_Z_AFFICHE_MAX);
        const R = poser(lp / a.z); let s = lp / R.width; if (R.height * s > hp) s = hp / R.height; // ne tient pas même au plus petit : réduit à l'affiche
        pdf(false); const E = poser(lp / a.z); s = Math.min(s, lp / E.width, hp / E.height); pdf(true);
        if (!out || s > out.echelle + 0.004) out = { z: a.z, echelle: s, pages: g.n, tient: a.tient, format: 'A4', orientation: g.feuille, grille: g, largeurPx: lp / a.z, l: R.width, h: R.height };
      });
    }
  } finally { pdf(false); el.classList.remove('imp-mesure'); }
  // aperçu : à la police de l'écran, sans puis avec les barres des tableaux (les coupes sont décalées de celles qui les précèdent)
  el.classList.add('imp-mesure'); let R = poser(out.largeurPx); out.coupes = out.grille ? [] : pdfCuts(el, R, out.pagePx * (R.width / out.l), R.height).slice(1, -1); el.classList.remove('imp-mesure');
  R = poser(out.largeurPx); out.lEcran = R.width; out.hEcran = R.height;
  const barres = Array.from(el.querySelectorAll('.no-print')).filter((x) => !x.parentElement.closest('.no-print')).map((x) => { const b = x.getBoundingClientRect(); return { y: b.top - R.top, h: b.height }; }).filter((b) => b.h > 0);
  if (barres.length) out.coupes = out.coupes.map((y) => { let dec = 0; barres.forEach((b) => { if (b.y - dec < y) dec += b.h; }); return y + dec; });
  return out;
}
// affiche à imprimer directement : une feuille par partie (copie du rapport placée derrière une fenêtre), traits de coupe et repère
function impAfficheDom(el, c, titre) {
  const g = c.grille; const racine = document.createElement('div'); const mm = (v) => `${Math.round(v * 100) / 100}mm`;
  const b = IMP_BANDE_MM; const lf = g.fen[0] + 2 * b; const hf = g.fen[1] + 2 * b; const rec = IMP_RECOUVREMENT_MM;
  const trait = (h, x, y, l) => { const t = document.createElement('div'); t.className = 'aff-t'; t.style.cssText = h ? `left:${mm(x)};top:${mm(y)};width:${mm(l)};height:0.2mm` : `left:${mm(x)};top:${mm(y)};width:0.2mm;height:${mm(l)}`; return t; };
  impAfficheTuiles(g).forEach((t) => {
    const f = document.createElement('div'); f.className = 'aff-feuille'; f.style.cssText = `width:${mm(lf)};height:${mm(hf - 0.6)}`;
    const fen = document.createElement('div'); fen.className = 'aff-fen'; fen.style.cssText = `left:${mm(b)};top:${mm(b)};width:${mm(g.fen[0])};height:${mm(g.fen[1])}`;
    const pos = document.createElement('div'); pos.className = 'aff-pos'; pos.style.cssText = `left:${mm(-t.x)};top:${mm(-t.y)};width:${mm((c.l * c.echelle) / IMP_PX_MM)}`;
    pos.appendChild(el.cloneNode(true)); fen.appendChild(pos); f.appendChild(fen);
    const k = b - 2; const D = b + g.fen[0]; const B = b + g.fen[1]; // traits plus courts que la bande : rien ne dépasse de la feuille
    [[b, b], [D, b], [b, B], [D, B]].forEach(([x, y]) => { f.appendChild(trait(true, x === b ? 0 : x + 1, y, k)); f.appendChild(trait(false, x, y === b ? 0 : y + 1, k)); });
    if (t.colonne < g.cols) { f.appendChild(trait(false, D - rec, 0, k)); f.appendChild(trait(false, D - rec, B + 1, k)); }
    if (t.ligne < g.rows) { f.appendChild(trait(true, 0, B - rec, k)); f.appendChild(trait(true, D + 1, B - rec, k)); }
    const rep = document.createElement('div'); rep.className = 'aff-rep'; rep.style.cssText = `left:${mm(b + 8)};top:${mm(B + 1.2)}`; rep.textContent = traduireAffiche(impAfficheRepere(t, g, titre), LANGUE); f.appendChild(rep);
    racine.appendChild(f);
  });
  if (racine.lastChild) racine.lastChild.style.breakAfter = 'auto';
  return racine;
}
// réglage en cours, mesure et sorties d'un plan (plan vide : rien — les autres impressions gardent leur comportement)
// 0.167.0-alpha.1 : ext = { reg, set, contenu } — réglage tenu par un modèle de liste (66n-listes-produits.jsx) ; contenu = ce qui change la mesure
function useMiseEnPage(plan, ref, boiteRef, forme, orientationForme, titre, ext) {
  // 0.197.0-alpha.1 : une liste (« listes:<nom> ») suit la mise en page commune des listes, ou la sienne quand elle est réglée à part
  const { db, act, uid, confirm } = useApp(); const nomPropre = String(plan || '').startsWith('listes:') ? plan : ''; const [propre, setPropre] = useState(() => !!nomPropre && !!impEnregistre(db, nomPropre)); if (nomPropre) plan = propre ? nomPropre : 'listes'; // eslint-disable-line no-param-reassign
  const orig = !!plan && !ext && impOrigine(plan); // 0.183.0-alpha.1 : schémas, listes, rapport — impression d'avant tant que rien n'est réglé
  const equipe = useMemo(() => (plan ? impReglage(db, plan) : null), [db, plan]);
  const [regE, setReg0] = useState(equipe); const reg = ext ? impReglageNorm(ext.reg) : regE; const [calc, setCalc] = useState(null); const [tour, setTour] = useState(0);
  const suivi = useRef(equipe); const [touche, setTouche] = useState(false); const actif = !orig || touche || !!(equipe && equipe.enregistre);
  // le réglage de l'équipe a changé (autre appareil, enregistrement) : suivi tant que rien n'a été ajusté ici
  useEffect(() => { if (!plan || ext) return; if (impEgal(reg, suivi.current)) setReg0(equipe); suivi.current = equipe; }, [equipe]);
  const cle = reg ? IMP_CLES.map((k) => reg[k]).join('|') : '';
  useLayoutEffect(() => {
    if (!plan || !ref.current) return;
    if (!actif) { ref.current.style.width = ''; ref.current.style.zoom = ''; setCalc(null); return; }
    const el = ref.current; const c = impMesurer(el, reg, orientationForme);
    const dispo = boiteRef.current ? boiteRef.current.clientWidth - 2 : 0; c.apercu = dispo > 0 ? Math.min(1, dispo / c.lEcran) : 1;
    el.style.zoom = String(c.apercu);
    setCalc((p) => (p && JSON.stringify(p) === JSON.stringify(c) ? p : c));
  }, [plan, cle, forme, orientationForme, db, tour, ext ? ext.contenu : '', actif]);
  // polices chargées après l'ouverture, fenêtre redimensionnée : nouvelle mesure
  useEffect(() => {
    if (!plan) return undefined; let vivant = true; const encore = () => { if (vivant) setTour((x) => x + 1); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(encore);
    let ro = null; if (typeof ResizeObserver === 'function' && boiteRef.current) { let l0 = boiteRef.current.clientWidth; ro = new ResizeObserver(() => { const l = boiteRef.current ? boiteRef.current.clientWidth : l0; if (Math.abs(l - l0) > 4) { l0 = l; encore(); } }); ro.observe(boiteRef.current); }
    // tableaux filtrés ou colonnes masquées dans l'aperçu : la hauteur change, nouvelle mesure
    let ro2 = null; if (orig && actif && typeof ResizeObserver === 'function' && ref.current) { let h0 = ref.current.offsetHeight; ro2 = new ResizeObserver(() => { if (ref.current && ref.current.classList.contains('pdf-mode')) return; /* PDF en cours de fabrication */ const h = ref.current ? ref.current.offsetHeight : h0; if (Math.abs(h - h0) > 4) { h0 = h; encore(); } }); ro2.observe(ref.current); }
    return () => { vivant = false; if (ro) ro.disconnect(); if (ro2) ro2.disconnect(); };
  }, [plan, actif]);
  if (!plan || !reg) return null;
  const peut = !ext && impPeutEnregistrer(db, uid, plan); const modifie = !ext && !impEgal(reg, equipe);
  const setReg = (patch) => { if (orig) setTouche(true); (ext ? ext.set : setReg0)((x) => impReglageNorm({ ...x, ...patch })); };
  const enregistrer = () => act((d) => impReglageSet(d, plan, reg, uid), 'Mise en page enregistrée pour toute l’équipe.');
  // retour à l'impression d'origine : ici seulement, ou pour l'équipe quand un réglage est enregistré
  const origine = async () => { if (!equipe.enregistre) { setTouche(false); setReg0(equipe); return; } if (await confirm({ title: 'Revenir à l’impression d’origine ?', body: 'La mise en page enregistrée est retirée pour toute l’équipe.', ok: 'Retirer la mise en page', danger: true })) { const r = act((d) => impReglageRetirer(d, plan), 'Mise en page d’origine rétablie.'); if (r && r.ok) { setTouche(false); setReg0(impDefaut()); } } };
  const marge = impMarge(reg); const nomExpl = (db.entreprise || {}).nom || ''; const T = reg.entete ? impEnteteTextes(titre, nomExpl, fmtDate(todayISO())) : null; const tr9 = (s) => traduireAffiche(s, LANGUE);
  const feuilleCss = calc ? impFeuilleCss(reg, calc, T ? { haut: [tr9(T.haut[0]), T.haut[1]], bas: tr9(T.bas) } : null, tr9(impPageTexte(1, 2)).split(/\s*[12]\s*/).filter(Boolean)) : '';
  const base = !actif || !calc ? {} : calc.grille
    ? { orientation: calc.orientation, format: 'imp-affiche', affiche: { grille: calc.grille, titre }, units: (el) => [{ el, pagePt: calc.grille.poster.map((v) => (v * 72) / 25.4), marge: 0, fit: 'page' }], zoneEl: (el) => impAfficheDom(el, calc, titre), zoom: calc.echelle,
      pageCss: `@page{size:${calc.grille.papier === 'a3' ? 'A3' : 'A4'} ${calc.orientation === 'paysage' ? 'landscape' : 'portrait'};margin:10mm}.report{width:auto!important;zoom:1!important}` }
    : { orientation: calc.orientation, format: `imp-${calc.format.toLowerCase()}`, zoom: calc.echelle, units: (el) => [{ el, orientation: calc.orientation, format: calc.format, fit: 'width', marge: marge === IMP_MARGE_MM ? undefined : (marge * 72) / 25.4 }], entete: T,
      pageCss: `@page{size:${calc.format} ${calc.orientation === 'paysage' ? 'landscape' : 'portrait'};margin:${marge}mm}.report{width:auto!important;zoom:1!important;border:0!important}@media print{.report{zoom:${Math.round(calc.echelle * 1000) / 1000}!important}}` };
  const sortie = { ...base, ...(feuilleCss ? { feuilleCss } : {}) };
  // réglage propre à cette liste : part de la mise en page affichée ; décoché : la sienne est retirée, elle suit de nouveau la commune
  const changerPropre = async (v) => {
    if (v) { suivi.current = impReglage(db, nomPropre); setPropre(true); setTouche(true); return; }
    if (impEnregistre(db, nomPropre)) { if (!(await confirm({ title: 'Reprendre la mise en page commune des listes ?', body: 'La mise en page propre à cette liste est retirée pour toute l’équipe.', ok: 'Retirer la mise en page', danger: true }))) return; const r = act((d) => impReglageRetirer(d, nomPropre), 'Cette liste suit de nouveau la mise en page commune.'); if (!r || !r.ok) return; }
    const c = impReglage(db, 'listes'); suivi.current = c; setPropre(false); setReg0(c); setTouche(false);
  };
  return { plan, propre: nomPropre ? { actif: propre, changer: changerPropre } : null, liste: !!ext, reg, setReg, calc, equipe, peut, modifie, enregistrer, reprendre: () => { setReg0(equipe); if (orig) setTouche(false); }, sortie, orig, actif, origine, classes: actif ? [...impClasses(reg), ...(orig ? ['imp-actif'] : [])] : [], style: actif ? impStyleVars(reg) : {}, noir: actif && reg.jeu === 'nb' };
}
function ImpChoix({ label, value, options, onChange, nom }) {
  return (<Group label={label}><div className="imp-choix" role="radiogroup" aria-label={label} data-imp-choix={nom}>
    {options.map((o) => <Btn key={o.id} size="sm" kind={value === o.id ? 'primary' : undefined} role="radio" aria-checked={value === o.id} data-imp-option={`${nom}:${o.id}`} onClick={() => onChange(o.id)}>{o.label}</Btn>)}</div></Group>);
}
function MiseEnPagePanneau({ mp }) {
  const tel = useTel(); const { reg, setReg, calc } = mp; const affiche = reg.format === 'affiche'; const A = impAlertes(reg, calc, mp.liste);
  const n = reg.feuilles != null ? reg.feuilles : calc && !calc.grille ? calc.pages : 1;
  const deListe = String(mp.plan).startsWith('listes'); const nomListe = mp.liste || deListe; const nomPlan = !mp.orig && !mp.liste;
  const pct = calc ? Math.round(calc.echelle * 100) : reg.taille;
  return (
    <details className="imp-panneau no-print" open={(!tel && !mp.liste && !mp.orig) || undefined} data-mise-en-page={mp.plan} data-imp-actif={mp.actif ? 'oui' : 'non'}>
      <summary><span>📄 Mise en page</span><span className="imp-resume" data-imp-resume="">{mp.actif ? impResumeTexte(calc) : 'impression d’origine : changez un réglage pour choisir le papier, les marges ou les couleurs'}</span>
        {mp.modifie ? <Chip tone="warn" data-imp-etat="modifie">modifiée pour cette impression</Chip> : !mp.liste && mp.equipe.enregistre ? <Chip data-imp-etat="equipe">mise en page de l’équipe</Chip> : null}</summary>
      <div className="imp-corps">
        {mp.propre && (mp.peut || mp.propre.actif) ? <div className="imp-large" data-imp-propre={mp.propre.actif ? 'oui' : 'non'}><Check checked={mp.propre.actif} disabled={!mp.peut} onChange={mp.propre.changer} label="Mise en page propre à cette liste" /><span className="help block">{mp.propre.actif ? 'Elle ne suit plus la mise en page commune des listes : enregistrez-la pour l’équipe.' : 'Décochée : toutes les listes partagent la même mise en page.'}</span></div> : null}
        <ImpChoix label="Papier" nom="format" value={reg.format} options={IMP_FORMATS} onChange={(v) => setReg({ format: v })} />
        <ImpChoix label="Sens du papier" nom="orientation" value={reg.orientation} options={IMP_ORIENTATIONS} onChange={(v) => setReg({ orientation: v })} />
        {affiche ? <ImpChoix label="Feuilles de l’affiche" nom="affiche" value={reg.affiche} options={IMP_AFFICHE_FEUILLES.map((k) => ({ id: k, label: `${k} feuilles` }))} onChange={(v) => setReg({ affiche: v })} /> : null}
        {affiche ? <ImpChoix label="Papier de l’affiche" nom="affichePapier" value={reg.affichePapier || 'a4'} options={IMP_AFFICHE_PAPIERS} onChange={(v) => setReg({ affichePapier: v })} /> : null}
        <Group label="Taille du texte" className="imp-large">
          <div className="imp-choix" role="radiogroup" aria-label="Taille du texte" data-imp-choix="ajustement">
            <Btn size="sm" kind={reg.ajustement === 'feuilles' ? 'primary' : undefined} role="radio" aria-checked={reg.ajustement === 'feuilles'} data-imp-option="ajustement:feuilles" onClick={() => setReg({ ajustement: 'feuilles' })}>{affiche ? 'Au plus grand sur l’affiche' : 'Tenir sur un nombre de feuilles'}</Btn>
            <Btn size="sm" kind={reg.ajustement === 'taille' ? 'primary' : undefined} role="radio" aria-checked={reg.ajustement === 'taille'} data-imp-option="ajustement:taille" onClick={() => setReg({ ajustement: 'taille', taille: clamp(pct, IMP_TAILLE_MIN, IMP_TAILLE_MAX) })}>Régler la taille du texte</Btn>
          </div>
          {reg.ajustement === 'feuilles' && !affiche ? <div className="imp-pas mt-2" data-imp-feuilles={reg.feuilles == null ? 'auto' : reg.feuilles}>
            <Btn size="sm" aria-label="Une feuille de moins" disabled={n <= 1} data-imp-feuilles-moins="" onClick={() => setReg({ feuilles: Math.max(1, n - 1) })}>−</Btn>
            <output aria-live="polite"><span translate="no">{n}</span>{' '}<span>feuille(s)</span></output>
            <Btn size="sm" aria-label="Une feuille de plus" disabled={n >= IMP_FEUILLES_MAX} data-imp-feuilles-plus="" onClick={() => setReg({ feuilles: Math.min(IMP_FEUILLES_MAX, n + 1) })}>＋</Btn>
            {reg.feuilles != null ? <Btn size="sm" data-imp-feuilles-auto="" onClick={() => setReg({ feuilles: null })}>Taille normale</Btn> : <span className="help">{!nomPlan && !nomListe ? 'taille normale du texte : l’impression prend les feuilles qu’il lui faut' : nomListe ? 'taille normale du texte : la liste prend les feuilles qu’il lui faut' : 'taille normale du texte : le plan prend les feuilles qu’il lui faut'}</span>}
          </div> : null}
          {reg.ajustement === 'taille' ? <div className="imp-taille mt-2">
            <input type="range" min={IMP_TAILLE_MIN} max={IMP_TAILLE_MAX} step="1" value={reg.taille} aria-label="Taille du texte, en pour cent" data-imp-taille="" onChange={(e) => setReg({ taille: Number(e.target.value) })} />
            <output className="font-bold">{`${reg.taille} %`}</output>
            <Btn size="sm" disabled={reg.taille === 100} onClick={() => setReg({ taille: 100 })}>100 %</Btn>
          </div> : null}
        </Group>
        {affiche ? null : <Group label="Marges">
          <div className="imp-taille"><input type="range" min={IMP_MARGE_MIN} max={IMP_MARGE_MAX} step="1" value={reg.marge != null ? reg.marge : IMP_MARGE_MM} aria-label="Marges, en millimètres" data-imp-marge="" onChange={(e) => setReg({ marge: Number(e.target.value) })} />
            <output className="font-bold">{`${reg.marge != null ? reg.marge : IMP_MARGE_MM} mm`}</output></div>
          {reg.entete && impMarge(reg) !== (reg.marge != null ? reg.marge : IMP_MARGE_MM) ? <span className="help">{`En-tête et pied répétés : ${IMP_MARGE_ENTETE} mm au moins.`}</span> : null}
        </Group>}
        {affiche ? null : <Group label="En-tête et pied sur chaque feuille">
          <span data-imp-entete={reg.entete ? 'oui' : 'non'}><Check checked={!!reg.entete} onChange={(v) => setReg({ entete: v })} label="Répéter le titre, l’exploitation, la date et le n° de page" /></span>
          {reg.entete ? <span className="help">Toujours écrits dans le PDF ; à l’impression directe, avec Chrome et Edge récents.</span> : null}
        </Group>}
        <ImpChoix label="Couleurs" nom="jeu" value={reg.jeu} options={IMP_JEUX} onChange={(v) => setReg({ jeu: v })} />
        <Group label="Couleur d’accent">
          {reg.jeu === 'nb' ? <span className="help">Sans couleur d’accent en noir et blanc.</span> : <div className="imp-couleur">
            <input type="color" value={reg.accent || '#17493a'} aria-label="Couleur d’accent" data-imp-accent="" onChange={(e) => setReg({ accent: e.target.value })} />
            {reg.accent ? <><code translate="no">{reg.accent}</code><Btn size="sm" data-imp-accent-retirer="" onClick={() => setReg({ accent: '' })}>Retirer la couleur</Btn></> : <span className="help">celle du jeu de couleurs</span>}
          </div>}
        </Group>
        {A.length ? <div className="imp-large space-y-1">{A.map((a) => <Notice key={a.id}><span data-imp-alerte={a.id}>{a.msg}</span></Notice>)}</div> : null}
        {affiche ? <p className="help imp-large" data-imp-affiche-aide="">Affiche : imprimez à 100 %, sans « ajuster à la page ». Coupez sur les traits, puis collez les feuilles en les faisant se recouvrir de 10 mm jusqu’aux tirets ; chaque feuille porte son repère (ligne et colonne).</p> : null}
        {mp.liste ? null : <div className="imp-large flex flex-wrap items-center gap-2">
          {mp.peut ? <Btn kind={mp.modifie ? 'primary' : undefined} size="sm" disabled={!mp.modifie && mp.equipe.enregistre} data-imp-enregistrer="" onClick={mp.enregistrer}>💾 Enregistrer pour l’équipe</Btn> : null}
          {mp.orig && mp.actif && (!mp.equipe.enregistre || mp.peut) ? <Btn size="sm" data-imp-origine="" onClick={mp.origine}>↺ Impression d’origine</Btn> : null}
          {mp.modifie && (!mp.orig || mp.equipe.enregistre) ? <Btn size="sm" data-imp-reprendre="" onClick={mp.reprendre}>↺ Reprendre la mise en page de l’équipe</Btn> : null}
          {!mp.peut && mp.orig ? <span className="help" data-imp-lecture="">{deListe ? 'Vos choix servent à cette impression seulement : la mise en page des listes s’enregistre pour l’équipe avec le droit de modifier les paramètres.' : mp.plan === 'rapport' ? 'Vos choix servent à cette impression seulement : la mise en page des rapports s’enregistre pour l’équipe avec le droit de modifier la traçabilité.' : 'Vos choix servent à cette impression seulement : la mise en page des schémas s’enregistre pour l’équipe avec le droit de modifier le plan de vinification ou les opérations.'}</span> : null}
          {!mp.peut && !mp.orig ? <span className="help" data-imp-lecture="">Vos choix servent à cette impression seulement : la mise en page de l’équipe s’enregistre avec le droit de modifier ce plan.</span> : null}
        </div>}
      </div>
    </details>
  );
}
// aperçu à l'échelle (mise en page active) ou rapport tel quel (impression d'origine) : même élément, pour ne pas refaire le rapport
function MiseEnPageApercu({ mp, children }) {
  return <div className={mp.actif ? 'imp-apercu' : undefined} data-imp-apercu={mp.actif ? '' : undefined}>{children}{mp.actif ? <MiseEnPageReperes calc={mp.calc} /> : null}</div>;
}
// repères de l'aperçu : feuilles suivantes (tirets), parties d'une affiche
function MiseEnPageReperes({ calc }) {
  if (!calc) return null; const k = calc.apercu || 1;
  if (calc.grille) {
    const g = calc.grille; const e = (IMP_PX_MM / calc.echelle) * (calc.lEcran / calc.l) * k; // millimètres de l'affiche → pixels de l'aperçu
    return (<>{Array.from({ length: g.cols - 1 }, (_, i) => <div key={`v${i}`} className="imp-coupe-v no-print" style={{ left: (i + 1) * g.pas[0] * e }} />)}
      {Array.from({ length: g.rows - 1 }, (_, i) => <div key={`h${i}`} className="imp-coupe no-print" style={{ top: (i + 1) * g.pas[1] * e }} />)}
      {impAfficheTuiles(g).map((t) => <span key={t.rang} className="imp-tuile no-print" data-imp-tuile={t.rang} style={{ left: t.x * e + 6, top: t.y * e + 4 }}><span>ligne</span>{' '}<b translate="no">{t.ligne}</b>{' · '}<span>colonne</span>{' '}<b translate="no">{t.colonne}</b></span>)}</>);
  }
  return <>{calc.coupes.map((y, i) => <div key={i} className="imp-coupe no-print" data-imp-coupe={i + 2} style={{ top: y * k }}><span><span>feuille</span>{' '}<b translate="no">{i + 2}</b></span></div>)}</>;
}
