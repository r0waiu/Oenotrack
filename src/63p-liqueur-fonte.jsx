/* ============ FONTE DE LIQUEUR (0.109.0-alpha.1 ; 0.110.0-alpha.1 : expédition — saccharose ou MCR, vin de réserve, TAV — et chaptalisation — tables de moût ou de vin) : besoin, recette, sucre, vin de fonte, cuve de stockage, contrôle, alertes ============
   Étude docs/etude-liqueurs/RAPPORT.md. Dans le formulaire de préparation d'une liqueur (Tirages › Préparer › « ＋ Fonte de liqueur ») :
   le titre et le volume donnent le sucre et le vin de fonte ; le sucre devient une ligne d'intrant (produit, lot du fournisseur) ;
   la liqueur peut être stockée dans une cuve vide (vraie occupation) ; masse volumique facultative en g/mL à 20 °C ; alertes (jamais
   un refus) : hausse de TAV de la cuvée, hausse de volume en Champagne, vin de fonte d'une autre appellation, cohérence de la fonte. */
const liqArrondi = (x, d) => Math.round(num(x) * 10 ** d) / 10 ** d;
const liqTexte = (x) => String(x).replace('.', ','); // nombre écrit comme une saisie (virgule décimale)

// recalcul de la fonte d'après le titre et le volume (ou le sucre saisi) : { fonte, volL? } — 0.110.0-alpha.1 : liqueur d'expédition
// (saccharose ou MCR) et liqueur de chaptalisation (tables : liqueur de moût ou de vin) ; r.vinL = vin ou moût de fonte
const liqTitreDefaut = (db, ptype, fo) => (ptype === 'liqueur_exp' ? liqTitreExp(db) /* 0.111.0-alpha.1 : réglable */ : ptype === 'liqueur_chaptal' ? LIQ_CHAPTAL_TITRE_DEFAUT[(fo && fo.methode) || 'liqueur_mout'] : num(tirageProfil(db).titreLiqueurGL) || 500);
function liqFonteRecalcul(db, f, sMout) {
  const p = tirageProfil(db); const fo = f.fonte || {}; const titre = num(fo.titreGL) > 0 ? num(fo.titreGL) : liqTitreDefaut(db, f.ptype, fo); const k = hasNum(fo.volSucreLkg) ? num(fo.volSucreLkg) : num(p.volSucreLkg) || SUCRE_VOL_PHYSIQUE_LKG;
  let r = null;
  if (f.ptype === 'liqueur_chaptal') { if (!(num(f.volL) > 0)) return null; const c = liqChaptalRecette(db, { methode: fo.methode, titreGL: titre, volL: f.volL, sMout: hasNum(fo.sMout) ? fo.sMout : sMout, k }); if (!c.ok) return { titre, k, erreur: c.msg }; r = { ...c, vinL: c.baseL }; }
  else if (f.ptype === 'liqueur_exp' && fo.base === 'mcr') { if (!(num(f.volL) > 0)) return null; const c = liqExpRecette({ base: 'mcr', titreGL: titre, volL: f.volL, mcrTeneurGL: hasNum(fo.mcrTeneurGL) ? fo.mcrTeneurGL : liqMcrTeneur(db) }); if (!c.ok) return { titre, k, erreur: c.msg }; r = c; }
  else { r = fo.depuisSucre && num(fo.sucreKg) > 0 ? liqRecette({ sucreKg: fo.sucreKg }, titre, k) : num(f.volL) > 0 ? liqRecette({ volL: f.volL }, titre, k) : null; if (!r || !r.ok) return null; }
  return { titre, k, r };
}

function LiqueurFonteChamps({ db, Rd, f, upd, old }) {
  const P = tirageProfil(db); const fo = f.fonte || {}; const exp = f.ptype === 'liqueur_exp'; const chap = f.ptype === 'liqueur_chaptal'; const mcr = exp && fo.base === 'mcr';
  const set = (patch) => upd({ fonte: { titreGL: liqTitreDefaut(db, f.ptype, { ...fo, ...patch }), volSucreLkg: num(P.volSucreLkg) || SUCRE_VOL_PHYSIQUE_LKG, ...fo, ...patch } });
  const srcP = f.sourcePortionId && Rd.portions[f.sourcePortionId] ? Rd.portions[f.sourcePortionId] : null; const srcLot = srcP ? srcP.lotId : '';
  const sMoutAuto = chap && (fo.methode || 'liqueur_mout') === 'liqueur_mout' && srcP ? liqSucresMout(db, Rd, f.sourcePortionId) : null; // 0.110.0-alpha.1 : sucres du moût de fonte
  const tavAuto = exp && srcLot ? liqDerniereValeur(db, srcLot, 'tav', f.date) : null; // 0.110.0-alpha.1 : TAV du vin de réserve
  const calc = liqFonteRecalcul(db, f, sMoutAuto); const ok = calc && calc.r;
  // valeurs calculées reportées dans le formulaire (le volume suit le sucre saisi ; le vin prélevé suit le vin de fonte tant qu'il n'a pas été changé)
  useEffect(() => {
    if (!ok) return; const r = calc.r; const s1 = liqArrondi(r.sucreKg, 2); const v1 = liqArrondi(r.vinL, 2); const patch = {};
    if (num(fo.sucreKg) !== s1 && !fo.depuisSucre) patch.sucreKg = liqTexte(s1); if (num(fo.vinL) !== v1) patch.vinL = v1; if (!fo.titreGL) patch.titreGL = calc.titre; if (!hasNum(fo.volSucreLkg)) patch.volSucreLkg = calc.k;
    if (mcr && liqArrondi(fo.mcrL, 2) !== liqArrondi(r.mcrL, 2)) patch.mcrL = liqArrondi(r.mcrL, 2); if (chap && sMoutAuto != null && !hasNum(fo.sMout)) patch.sMout = sMoutAuto; if (chap && r.teneurGL && num(fo.teneurGL) !== num(r.teneurGL)) patch.teneurGL = r.teneurGL; if (chap && !fo.methode) patch.methode = methode;
    if (exp && tavAuto && !hasNum(fo.tavVin)) patch.tavVin = tavAuto.v; if (mcr && !hasNum(fo.mcrTeneurGL)) patch.mcrTeneurGL = liqMcrTeneur(db); // 0.111.0-alpha.1 : sucres du MCR réglés pour l'équipe
    const up = {}; if (Object.keys(patch).length) up.fonte = { ...fo, ...patch };
    if (fo.depuisSucre && liqArrondi(f.volL, 2) !== liqArrondi(r.volL, 2)) up.volL = String(liqArrondi(r.volL, 2));
    if (f.sourcePortionId && f.vinAuto !== false && liqArrondi(f.sourceVolL, 2) !== v1) up.sourceVolL = String(v1);
    if (Object.keys(up).length) upd(up);
  }, [ok && calc.r.volL, ok && calc.r.sucreKg, ok && calc.r.vinL, ok && calc.r.mcrL, f.sourcePortionId, fo.depuisSucre, sMoutAuto, tavAuto && tavAuto.v]);
  // besoin d'après une cuvée prévue ou un volume de vin saisi (liqueur de tirage)
  const cuvees = []; chantiersTirage(db).forEach((c) => (Array.isArray(c.cuvees) ? c.cuvees : []).forEach((x) => { if (x && x.id) cuvees.push({ c, x, val: `${c.id}|${x.id}` }); }));
  const bs = f.besoin || {}; const cv = cuvees.find((y) => y.val === bs.cuvee); const vinB = cv ? (num(cv.x.vinHL) > 0 ? num(cv.x.vinHL) * 100 : sum(cv.x.sources || [], (s) => num(s.volL))) : num(bs.vinL); const ptB = cv && hasNum(cv.x.pointGL) ? num(cv.x.pointGL) : hasNum(bs.pointGL) ? num(bs.pointGL) : null;
  const besoin = f.ptype === 'liqueur_tirage' && vinB > 0 && ptB != null ? liqTirageBesoin(db, { vinL: vinB, pointGL: ptB, titreGL: calc ? calc.titre : null }) : null;
  const cuveeLots = cv ? uniq((cv.x.sources || []).map((s) => s.lotId || (Rd.portions[s.portionId] || {}).lotId).filter(Boolean)) : [];
  const fControle = { ...f, volL: num(f.volL), fonte: { ...fo, ...(ok ? { vinL: calc.r.vinL, mcrL: calc.r.mcrL } : {}) } };
  const tavLiq = exp && ok ? liqTavLiqueur(f.sourcePortionId && num(f.sourceVolL) > 0 ? num(f.sourceVolL) : calc.r.vinL, fo.tavVin, num(f.volL)) : null;
  const alertes = [...(calc && calc.erreur ? [calc.erreur] : []), ...liqControle(fControle), ...(f.ptype === 'liqueur_tirage' ? liqTirageAlertes(db, Rd, { besoin: besoin && besoin.ok ? besoin : null, champagne: profilAChampagne(db), sourceLotId: srcLot, cuveeLotIds: cuveeLots }) : []),
    ...(exp && liqDistillatDans(db, f.lignes) ? ['Distillat de vin dans les ingrédients : intrant autorisé (règlement (UE) 2019/934), la hausse de TAV au dégorgement doit rester sous 0,5 % vol.'] : [])];
  const qSrc = srcLot && Rd.lots[srcLot] ? Rd.lots[srcLot].qualif : null; const qDeclasse = qSrc && f.qualifId && rang(qSrc) < rang(f.qualifId);
  // sucre (ou MCR) : produit et lot du fournisseur
  const sucres = mcr ? liqMcrProposes(db) : liqSucresProposes(db); const lotsSucre = (db.arrivages || []).filter((a) => a && a.produitId === fo.sucreProduitId).map((a) => ({ a, rest: arrivalRest(Rd, a) })).filter((x) => x.rest > 0 || x.a.id === fo.sucreArrivageId);
  const pSucre = sucres.find((p) => p.id === fo.sucreProduitId); const qteSucre = pSucre && ok ? (mcr ? calc.r.mcrL * (LIQ_UNITES_MCR[String(pSucre.unite).toLowerCase()] || 1) : calc.r.sucreKg * (LIQ_UNITES_SUCRE[String(pSucre.unite).toLowerCase()] || 1)) : null;
  // cuve de stockage
  const cuves = liqCuvesLibres(db, Rd, f.contenantId, old && old.prepId); const cuve = (db.contenants || []).find((c) => c.id === f.contenantId);
  const dMes = liqDensiteLire(hasNum(fo.densite20) ? fo.densite20 : fo.densite); const dAtt = ok && !(chap && (fo.methode || 'liqueur_mout') === 'liqueur_mout') && !mcr ? liqDensiteAttendue(calc.titre, calc.k) : null;
  const methode = fo.methode || 'liqueur_mout'; const titresTables = chap ? (chaptalMethode(methode).titres || []) : [];
  const baseLabel = chap ? (methode === 'liqueur_mout' ? 'Moût de fonte' : 'Vin de fonte') : exp ? 'Vin de réserve' : 'Vin de fonte';
  return (<div className="grid gap-3" data-liqueur-fonte={f.ptype}>
    {f.ptype === 'liqueur_tirage' ? <details className="rounded-md border border-line p-3" open={!old} data-liqueur-besoin="">
      <summary className="font-medium">Besoin de liqueur</summary>
      <div className="mt-2 grid gap-2">
        <G n={3}>
          <Field label="Cuvée prévue"><SI plain value={bs.cuvee || ''} onChange={(v) => upd({ besoin: { ...bs, cuvee: v } })} options={[{ value: '', label: 'Aucune (saisir le vin)' }, ...cuvees.map((y) => ({ value: y.val, label: `${y.c.numero || ''} · ${y.x.nom}`, donnee: true }))]} aria-label="Cuvée prévue" data-liqueur-cuvee="" /></Field>
          {!cv ? <Field label="Vin de base à tirer (hL)"><VI value={bs.vinL || ''} onChange={(v) => upd({ besoin: { ...bs, vinL: v } })} aria-label="Vin de base à tirer" /></Field> : <Group label="Vin de base de la cuvée"><div className="num pt-2">{fmtL(vinB)}</div></Group>}
          {!cv || !hasNum(cv.x.pointGL) ? <Field label="Point de tirage (g/L)"><NI value={bs.pointGL ?? ''} onChange={(v) => upd({ besoin: { ...bs, pointGL: v } })} placeholder="ex. 24" aria-label="Point de tirage du besoin" /></Field> : <Group label="Point de tirage"><div className="num pt-2">{`${fmt(ptB, 1)} g/L`}</div></Group>}
        </G>
        {besoin && besoin.ok ? <p className="text-sm" data-liqueur-besoin-resultat=""><span>{`Liqueur à préparer : ${fmtL(besoin.liqueurL)} à ${fmt(besoin.titreGL, 0)} g/L (mixtion ${fmtL(besoin.liqueurMixL)}, levain ${fmtL(besoin.liqueurLevainL)}) ; la cuvée gagne ${fmt(besoin.tavGagne, 2)} % vol.`}</span> <Btn size="sm" onClick={() => upd({ volL: String(liqArrondi(besoin.liqueurL, 2)), fonte: { ...fo, depuisSucre: false } })} data-liqueur-besoin-appliquer="">Préparer ce volume</Btn></p> : <p className="help">Choisissez une cuvée prévue ou saisissez le vin et le point de tirage.</p>}
      </div>
    </details> : null}
    <div className="rounded-md border border-line p-3 grid gap-2" data-liqueur-recette="">
      <div className="font-medium">Recette</div>
      {chap ? <G>
        <Field label="Méthode (tables de chaptalisation)"><SI plain value={methode} onChange={(v) => set({ methode: v, titreGL: LIQ_CHAPTAL_TITRE_DEFAUT[v], depuisSucre: false })} options={LIQ_CHAPTAL_METHODES.map((m) => ({ value: m, label: chaptalMethode(m).label }))} aria-label="Méthode de la liqueur de chaptalisation" data-liqueur-methode="" /></Field>
        <Field label="Titre des tables (g/L)"><SI plain value={String(num(fo.titreGL) || LIQ_CHAPTAL_TITRE_DEFAUT[methode])} onChange={(v) => set({ titreGL: num(v) })} options={titresTables.map((x) => ({ value: String(x.nominal), label: `${fmt(x.nominal, x.nominal % 1 ? 1 : 0)} g/L${x.reel !== x.nominal ? ` (sucres réels ${fmt(x.reel, 0)} g/L)` : ''}` }))} aria-label="Titre de la liqueur de chaptalisation" data-liqueur-titre-tables="" /></Field>
      </G> : null}
      {exp ? <G>
        <Field label="Base sucrée"><SI plain value={fo.base || 'saccharose'} onChange={(v) => set({ base: v, sucreProduitId: '', sucreArrivageId: '', depuisSucre: false })} options={LIQ_EXP_BASES.map(([v, l]) => ({ value: v, label: l }))} aria-label="Base sucrée de la liqueur" data-liqueur-base="" /></Field>
        {mcr ? <Field label="Sucres du MCR (g/L)" help="Indiqués sur la fiche du MCR."><NI value={fo.mcrTeneurGL ?? ''} onChange={(v) => set({ mcrTeneurGL: v })} placeholder={String(liqMcrTeneur(db))} aria-label="Sucres du MCR" data-liqueur-mcr-teneur="" /></Field> : <div />}
      </G> : null}
      <G n={3}>
        {chap ? null : <Field label="Titre de la liqueur (g/L de sucre)" help="Repris partout où la liqueur sert (mixtion, correction, dégorgement)."><NI value={fo.titreGL ?? ''} onChange={(v) => set({ titreGL: v })} placeholder={String(liqTitreDefaut(db, f.ptype, fo))} aria-label="Titre de la liqueur" data-liqueur-titre="" /></Field>}
        {mcr ? <Group label="MCR"><div className="num pt-2" data-liqueur-mcr="">{ok ? fmtL(calc.r.mcrL) : '—'}</div><div className="help">{ok ? `Soit ${fmt(calc.r.sucreKg, 1)} kg de sucres.` : 'Indiquez le volume.'}</div></Group>
          : <Field label="Sucre (kg)" help={chap ? 'Calculé d’après le volume et les sucres du moût (tables).' : 'Calculé d’après le volume ; saisi, il donne le volume.'}><NI value={fo.sucreKg ?? ''} onChange={(v) => set({ sucreKg: v, depuisSucre: !chap && hasNum(v) && num(v) > 0 })} aria-label="Sucre de la fonte (kg)" data-liqueur-sucre-kg="" disabled={chap} /></Field>}
        <Group label={baseLabel}><div className="num pt-2" data-liqueur-vin="">{ok ? fmtL(calc.r.vinL) : '—'}</div><div className="help">{ok ? (mcr ? 'Le MCR remplace une partie du vin.' : `Le sucre ajoute ${fmtL(calc.r.augmentationL)} (${fmt(calc.k, 4)} L/kg).`) : 'Indiquez le volume ou le sucre.'}</div></Group>
        {chap && methode === 'liqueur_mout' ? <Field label="Sucres du moût de fonte (g/L)" help={sMoutAuto != null ? `D’après les analyses du moût : ${fmt(sMoutAuto, 1)} g/L.` : 'D’après l’analyse du moût (TAP × 16,83).'} champ="sMout"><NI value={fo.sMout ?? ''} onChange={(v) => set({ sMout: v })} aria-label="Sucres du moût de fonte" data-liqueur-smout="" /></Field> : null}
      </G>
      <div data-champ="sucre"><G>
        <Field label={mcr ? 'MCR utilisé (produit)' : 'Sucre utilisé (produit)'}><SI plain value={fo.sucreProduitId || ''} onChange={(v) => set({ sucreProduitId: v, sucreArrivageId: '' })} options={[{ value: '', label: 'À noter dans les ingrédients' }, ...sucres.map((p) => ({ value: p.id, label: p.nom, donnee: true }))]} aria-label="Sucre de la fonte" data-liqueur-sucre="" /></Field>
        <Field label="Lot du fournisseur"><SI plain value={fo.sucreArrivageId || ''} onChange={(v) => set({ sucreArrivageId: v })} options={blocOptions(db, [{ value: '', label: fo.sucreProduitId ? 'Choisir le lot…' : '—' }, ...lotsSucre.map((x) => ({ value: x.a.id, label: `${x.a.numLot || '?'} · reste ${fmt(x.rest, 2)}`, donnee: true }))], 'arrivage')} aria-label="Lot du sucre" data-liqueur-sucre-lot="" /></Field>
      </G>{pSucre && qteSucre != null ? <p className="help" data-liqueur-sucre-ligne="">{`Noté dans les intrants : ${fmt(qteSucre, qteSucre % 1 ? 2 : 0)} ${pSucre.unite} de ${pSucre.nom}.`}</p> : null}</div>
      <CF k="source" group label={`${baseLabel} prélevé`}><div className="grid2"><PortionSelect db={db} Rd={Rd} value={f.sourcePortionId} onChange={(v) => upd({ sourcePortionId: v, vinAuto: true })} placeholder="Aucun (pas de prélèvement)" /><VI value={f.sourceVolL} onChange={(v) => upd({ sourceVolL: v, vinAuto: false })} placeholder="Volume prélevé (hL)" /></div></CF>
      {exp ? <G>
        <Field label="TAV du vin de réserve (% vol)" help={tavAuto ? `Dernière analyse : ${fmt(tavAuto.v, 2)} % vol.` : 'Facultatif : sert à la hausse de TAV au dégorgement.'}><NI value={fo.tavVin ?? ''} onChange={(v) => set({ tavVin: v })} aria-label="TAV du vin de réserve" data-liqueur-tav-vin="" /></Field>
        <Group label="TAV de la liqueur"><div className="num pt-2" data-liqueur-tav="">{tavLiq != null ? `${fmt(tavLiq, 2)} % vol` : '—'}</div><div className="help">Gardé avec la liqueur ; son SO₂ se calcule d’après ses ingrédients (ou sa dernière analyse).</div></Group>
      </G> : null}
      {qDeclasse ? <Notice tone="warn"><span data-liqueur-declasse="">{`${baseLabel} ${qLabel(qSrc)} : la liqueur et les vins qui la reçoivent seront ${qLabel(qSrc)} (revendication la plus basse).`}</span></Notice> : null}
    </div>
    <div className="rounded-md border border-line p-3 grid gap-2" data-liqueur-cuve="">
      <div className="font-medium">Cuve de stockage</div>
      <Field label="Cuve" help="Facultatif : la cuve doit être vide ; elle ne reçoit pas de vin tant qu’il reste de la liqueur." champ="contenantId"><SI plain value={f.contenantId || ''} onChange={(v) => upd({ contenantId: v })} options={[{ value: '', label: 'Sans cuve (bidons, petits volumes)' }, ...cuves.map((c) => ({ value: c.id, label: `${c.nom}${num(c.volMax) > 0 ? ` · ${fmtL(c.volMax)}` : ''}`, donnee: true }))]} aria-label="Cuve de stockage de la liqueur" data-liqueur-cuve-choix="" /></Field>
      {cuve && num(cuve.volMax) > 0 && num(f.volL) > num(cuve.volMax) + VOL_TOLERANCE_L ? <p className="text-sm text-bad" data-liqueur-cuve-petite="">{`${cuve.nom} est trop petite (${fmtL(cuve.volMax)}).`}</p> : null}
    </div>
    <div className="rounded-md border border-line p-3 grid gap-2" data-liqueur-controle="">
      <div className="font-medium">Contrôle (facultatif)</div>
      <G n={3}>
        <Field label="Masse volumique mesurée (g/mL)" help="En g/mL ; une valeur en kg/m³ est convertie."><NI value={fo.densite ?? ''} onChange={(v) => set({ densite: v })} placeholder={dAtt ? fmt(dAtt, 3) : 'ex. 1,178'} aria-label="Masse volumique mesurée" data-liqueur-densite="" /></Field>
        <Field label="Température (°C)"><NI value={fo.tempC ?? ''} onChange={(v) => set({ tempC: v })} aria-label="Température de la mesure" /></Field>
        <Group label="Attendue à 20 °C"><div className="num pt-2" data-liqueur-densite-attendue="">{dAtt ? `${fmt(dAtt, 4)} g/mL` : '—'}</div>{dMes && dAtt ? <div className="help">{`Écart ${fmt((dMes - dAtt) / dAtt * 100, 2)} %`}</div> : null}</Group>
      </G>
    </div>
    {alertes.length ? <div data-liqueur-alertes={alertes.length}><Notice tone="warn" title="À vérifier"><ul className="list-disc pl-5">{alertes.map((a, i) => <li key={i}>{a}</li>)}</ul></Notice></div> : null}
  </div>);
}

// liqueur stockée en cuve : vider la cuve ou transférer la liqueur (opération « alimentation » de la préparation)
function LiqueurCuveSheet({ prepId, onClose }) {
  const { db, act } = useApp(); const R = useMemo(() => getR(db), [db]); const p = (R.preps || {})[prepId]; const actF = useActFiche();
  const [f, setF] = useState({ date: todayISO(), etape: 'vidage', versContenantId: '', notes: '' }); const upd = (x) => setF((y) => ({ ...y, ...x }));
  if (!p) return null; const cuve = (db.contenants || []).find((c) => c.id === p.contenantId);
  const cuves = liqCuvesLibres(db, R, '', prepId).filter((c) => c.id !== p.contenantId);
  const valider = () => { const s = { type: 'alimentation', date: f.date, prepId, etape: f.etape, notes: f.notes, ...(f.etape === 'vidage' ? { volMesureL: 0 } : { versContenantId: f.versContenantId }) };
    if (f.etape === 'transfert' && !f.versContenantId) return actF(() => fail('Choisissez la cuve de destination.', { champ: 'versContenantId' }));
    const r = actF((d) => opSave(d, s), f.etape === 'vidage' ? 'Cuve vidée : liqueur terminée.' : 'Liqueur transférée.'); if (r && r.ok) onClose(); };
  return (<Sheet title={`Liqueur ${p.code}`} sub={liqCuveTexte(p)} onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={valider} data-liqueur-cuve-ok="">✓ Valider</Btn></>}>
    <div className="grid gap-3" data-liqueur-cuve-sheet="">
      <p className="text-sm">{cuve ? `Dans ${cuve.nom} depuis le ${fmtDate(p.date)}.` : 'Sans cuve.'}</p>
      <G><Field label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></Field>
        <Field label="Que faire ?"><SI plain value={f.etape} onChange={(v) => upd({ etape: v })} options={LIQ_ETAPES_CUVE.map(([v, l]) => ({ value: v, label: l }))} aria-label="Que faire de la liqueur" data-liqueur-cuve-etape="" /></Field></G>
      {f.etape === 'transfert' ? <Field label="Cuve de destination" champ="versContenantId"><SI plain value={f.versContenantId} onChange={(v) => upd({ versContenantId: v })} options={[{ value: '', label: 'Choisir…' }, ...cuves.map((c) => ({ value: c.id, label: `${c.nom}${num(c.volMax) > 0 ? ` · ${fmtL(c.volMax)}` : ''}`, donnee: true }))]} aria-label="Cuve de destination de la liqueur" data-liqueur-cuve-vers="" /></Field> : <p className="help">{`Le reste (${fmtL(p.remaining)}) est noté comme terminé ou jeté ; la cuve redevient libre.`}</p>}
      <Field label="Notes"><TI value={f.notes} onChange={(v) => upd({ notes: v })} /></Field>
    </div>
  </Sheet>);
}

// 0.110.0-alpha.1 : liste des liqueurs d'expédition (Dégorgement) ou de chaptalisation (Vinification) : titre, base, TAV, SO₂, cuve
function LiqueursTable({ ptype, module, onEdit, empty }) {
  const { db, R } = useApp(); const lect = useLectureSeule(module); const [liqCuve, setLiqCuve] = useState(null); const [fiche, setFiche] = useState(null);
  const Q = Object.values(R.preps || {}).filter((p) => p.ptype === ptype).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const opDe = (p) => (db.ops || []).find((x) => x.id === p.opId) || (db.ops || []).find((x) => x.prepId === p.id && x.type === 'preparation');
  const titre = (p) => { const fo = liqFonteDe(opDe(p)); if (!(num(fo.titreGL) > 0)) return '—'; const b = ptype === 'liqueur_exp' ? (fo.base === 'mcr' ? 'MCR' : 'saccharose') : ptype === 'liqueur_chaptal' ? (fo.methode === 'liqueur_vin' ? 'de vin' : 'de moût') : ''; return `${fmt(fo.titreGL, num(fo.titreGL) % 1 ? 1 : 0)} g/L${b ? ` · ${b}` : ''}`; };
  return (<>
    <TblCartes rows={Q} empty={empty} cols={[{ h: 'Liqueur', r: (p) => <b translate="no">{p.code}</b> }, { h: 'Revendication', r: (p) => <QChip id={p.qualif} /> }, { h: 'Date', r: (p) => <span className="num">{fmtDate(p.date)}</span> },
      { h: 'Titre', r: (p) => <span data-liqueur-titre-liste={p.id}>{titre(p)}</span> },
      ...(ptype === 'liqueur_exp' ? [{ h: 'TAV · SO₂', r: (p) => { const fo = liqFonteDe(opDe(p)); const so = liqSo2Prep(db, R, p.id); return <span className="text-xs" data-liqueur-tav-so2={p.id}>{[hasNum(fo.tavLiqueur) ? `${fmt(fo.tavLiqueur, 2)} % vol` : '', so ? `SO₂ ${fmt(so.v, 0)} mg/L${so.source === 'analyse' ? ' (analyse)' : ''}` : ''].filter(Boolean).join(' · ') || '—'}</span>; } }] : []),
      { h: 'Préparé', cls: 'r', r: (p) => <span className="num">{litres(p.vol)}</span> }, { h: 'Reste', cls: 'r', r: (p) => <b className={cx('num', p.remaining < -0.01 && 'text-bad')}>{litres(p.remaining)}</b> },
      { h: 'Cuve', r: (p) => { const c = p.contenantId && p.remaining > LIQ_RESTE_MIN_L ? (db.contenants || []).find((x) => x.id === p.contenantId) : null; return c ? <span className="flex flex-wrap items-center gap-1" data-liqueur-en-cuve={p.id}><span translate="no">{c.nom}</span>{!lect ? <Btn size="sm" onClick={(e) => { e.stopPropagation(); setLiqCuve(p.id); }} data-liqueur-cuve-ouvrir={p.id}>Vider / transférer…</Btn> : null}</span> : '—'; } },
      { h: 'Utilisée pour', r: (p) => <span className="flex flex-wrap gap-x-2">{uniq((R.prepUse || []).filter((u) => u.prepId === p.id).map((u) => u.lotId).filter(Boolean)).map((id) => <LotLink key={id} id={id} />)}</span> },
      { h: '', r: (p) => <span className="flex flex-wrap gap-1">{opDe(p) ? <FicheFonteBtn prepId={p.id} onOpen={setFiche} /> : null}{opDe(p) && onEdit ? <OpBtns op={opDe(p)} onEdit={onEdit} /> : null}</span> }]} />
    {liqCuve ? <LiqueurCuveSheet prepId={liqCuve} onClose={() => setLiqCuve(null)} /> : null}
    {fiche ? <FicheFonteSheet prepId={fiche} onClose={() => setFiche(null)} /> : null}
  </>);
}

// 0.110.0-alpha.1 : Vinification › Opérations & Assemblages › « Liqueurs de chaptalisation »
function LiqueursChaptalVue() {
  const { camp } = useApp(); const lect = useLectureSeule('ops'); const [form, setForm] = useState(null);
  return (<div data-liqueurs-chaptal="">
    <Aide id="liqueurs-chaptal" titre="Liqueurs de chaptalisation">Préparez ici une liqueur de moût (600 ou 700 g/L) ou de vin (500 ou 613,5 g/L) selon les tables de chaptalisation, stockée dans une cuve à part et prise ensuite par plusieurs enrichissements. Pour une seule cuve, la liqueur peut aussi se préparer dans la cuve à enrichir : choisissez « Liqueur de moût préparée dans la cuve » dans l’enrichissement.</Aide>
    <Sec title="Liqueurs de chaptalisation" right={lect || camp.figee ? null : <span className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => setForm({ type: 'preparation', preset: { ptype: 'liqueur_chaptal', fonte: { methode: 'liqueur_mout', titreGL: LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout } } })} data-liqueur-chaptal-nouvelle="">＋ Fonte de liqueur de chaptalisation</Btn><Btn onClick={() => setForm({ type: 'enrichissement' })} data-enrich-nouveau="">＋ Enrichissement</Btn></span>}>
      <LiqueursTable ptype="liqueur_chaptal" module="ops" onEdit={(id) => setForm({ editId: id })} empty="Aucune liqueur de chaptalisation." />
    </Sec>
    {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
  </div>);
}
