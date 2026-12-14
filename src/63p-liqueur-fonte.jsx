/* ============ FONTE DE LIQUEUR (0.109.0-alpha.1) : besoin, recette, sucre, vin de fonte, cuve de stockage, contrôle, alertes ============
   Étude docs/etude-liqueurs/RAPPORT.md. Dans le formulaire de préparation d'une liqueur (Tirages › Préparer › « ＋ Fonte de liqueur ») :
   le titre et le volume donnent le sucre et le vin de fonte ; le sucre devient une ligne d'intrant (produit, lot du fournisseur) ;
   la liqueur peut être stockée dans une cuve vide (vraie occupation) ; masse volumique facultative en g/mL à 20 °C ; alertes (jamais
   un refus) : hausse de TAV de la cuvée, hausse de volume en Champagne, vin de fonte d'une autre appellation, cohérence de la fonte. */
const liqArrondi = (x, d) => Math.round(num(x) * 10 ** d) / 10 ** d;
const liqTexte = (x) => String(x).replace('.', ','); // nombre écrit comme une saisie (virgule décimale)

// recalcul de la fonte d'après le titre et le volume (ou le sucre saisi) : { fonte, volL? }
function liqFonteRecalcul(db, f) {
  const p = tirageProfil(db); const fo = f.fonte || {}; const titre = num(fo.titreGL) > 0 ? num(fo.titreGL) : num(p.titreLiqueurGL) || 500; const k = hasNum(fo.volSucreLkg) ? num(fo.volSucreLkg) : num(p.volSucreLkg) || SUCRE_VOL_PHYSIQUE_LKG;
  const r = fo.depuisSucre && num(fo.sucreKg) > 0 ? liqRecette({ sucreKg: fo.sucreKg }, titre, k) : num(f.volL) > 0 ? liqRecette({ volL: f.volL }, titre, k) : null;
  if (!r || !r.ok) return null; return { titre, k, r };
}

function LiqueurFonteChamps({ db, Rd, f, upd, old }) {
  const P = tirageProfil(db); const fo = f.fonte || {}; const set = (patch) => upd({ fonte: { titreGL: num(P.titreLiqueurGL) || 500, volSucreLkg: num(P.volSucreLkg) || SUCRE_VOL_PHYSIQUE_LKG, ...fo, ...patch } });
  const calc = liqFonteRecalcul(db, f);
  // valeurs calculées reportées dans le formulaire (le volume suit le sucre saisi ; le vin prélevé suit le vin de fonte tant qu'il n'a pas été changé)
  useEffect(() => {
    if (!calc) return; const r = calc.r; const s1 = liqArrondi(r.sucreKg, 2); const v1 = liqArrondi(r.vinL, 2); const patch = {};
    if (num(fo.sucreKg) !== s1 && !fo.depuisSucre) patch.sucreKg = liqTexte(s1); if (num(fo.vinL) !== v1) patch.vinL = v1; if (!fo.titreGL) patch.titreGL = calc.titre; if (!hasNum(fo.volSucreLkg)) patch.volSucreLkg = calc.k;
    const up = {}; if (Object.keys(patch).length) up.fonte = { ...fo, ...patch };
    if (fo.depuisSucre && liqArrondi(f.volL, 2) !== liqArrondi(r.volL, 2)) up.volL = String(liqArrondi(r.volL, 2));
    if (f.sourcePortionId && f.vinAuto !== false && liqArrondi(f.sourceVolL, 2) !== v1) up.sourceVolL = String(v1);
    if (Object.keys(up).length) upd(up);
  }, [calc && calc.r.volL, calc && calc.r.sucreKg, calc && calc.r.vinL, f.sourcePortionId, fo.depuisSucre]);
  // besoin d'après une cuvée prévue ou un volume de vin saisi
  const cuvees = []; chantiersTirage(db).forEach((c) => (Array.isArray(c.cuvees) ? c.cuvees : []).forEach((x) => { if (x && x.id) cuvees.push({ c, x, val: `${c.id}|${x.id}` }); }));
  const bs = f.besoin || {}; const cv = cuvees.find((y) => y.val === bs.cuvee); const vinB = cv ? (num(cv.x.vinHL) > 0 ? num(cv.x.vinHL) * 100 : sum(cv.x.sources || [], (s) => num(s.volL))) : num(bs.vinL); const ptB = cv && hasNum(cv.x.pointGL) ? num(cv.x.pointGL) : hasNum(bs.pointGL) ? num(bs.pointGL) : null;
  const besoin = vinB > 0 && ptB != null ? liqTirageBesoin(db, { vinL: vinB, pointGL: ptB, titreGL: calc ? calc.titre : null }) : null;
  const srcLot = f.sourcePortionId && Rd.portions[f.sourcePortionId] ? Rd.portions[f.sourcePortionId].lotId : '';
  const cuveeLots = cv ? uniq((cv.x.sources || []).map((s) => s.lotId || (Rd.portions[s.portionId] || {}).lotId).filter(Boolean)) : [];
  const alertes = [...liqControle({ ...f, volL: num(f.volL), fonte: { ...fo, ...(calc ? { vinL: calc.r.vinL } : {}) } }), ...(f.ptype === 'liqueur_tirage' ? liqTirageAlertes(db, Rd, { besoin: besoin && besoin.ok ? besoin : null, champagne: profilAChampagne(db), sourceLotId: srcLot, cuveeLotIds: cuveeLots }) : [])];
  const qSrc = srcLot && Rd.lots[srcLot] ? Rd.lots[srcLot].qualif : null; const qDeclasse = qSrc && f.qualifId && rang(qSrc) < rang(f.qualifId);
  // sucre : produit et lot du fournisseur
  const sucres = liqSucresProposes(db); const lotsSucre = (db.arrivages || []).filter((a) => a && a.produitId === fo.sucreProduitId).map((a) => ({ a, rest: arrivalRest(Rd, a) })).filter((x) => x.rest > 0 || x.a.id === fo.sucreArrivageId);
  const pSucre = sucres.find((p) => p.id === fo.sucreProduitId); const qteSucre = pSucre && calc ? calc.r.sucreKg * (LIQ_UNITES_SUCRE[String(pSucre.unite).toLowerCase()] || 1) : null;
  // cuve de stockage
  const cuves = liqCuvesLibres(db, Rd, f.contenantId, old && old.prepId); const cuve = (db.contenants || []).find((c) => c.id === f.contenantId);
  const dMes = liqDensiteLire(hasNum(fo.densite20) ? fo.densite20 : fo.densite); const dAtt = calc ? liqDensiteAttendue(calc.titre, calc.k) : null;
  return (<div className="grid gap-3" data-liqueur-fonte="">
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
      <G n={3}>
        <Field label="Titre de la liqueur (g/L de sucre)" help="Repris partout où la liqueur sert (mixtion, correction, dégorgement)."><NI value={fo.titreGL ?? ''} onChange={(v) => set({ titreGL: v })} placeholder={String(P.titreLiqueurGL || 500)} aria-label="Titre de la liqueur" data-liqueur-titre="" /></Field>
        <Field label="Sucre (kg)" help="Calculé d’après le volume ; saisi, il donne le volume."><NI value={fo.sucreKg ?? ''} onChange={(v) => set({ sucreKg: v, depuisSucre: hasNum(v) && num(v) > 0 })} aria-label="Sucre de la fonte (kg)" data-liqueur-sucre-kg="" /></Field>
        <Group label="Vin de fonte"><div className="num pt-2" data-liqueur-vin="">{calc ? fmtL(calc.r.vinL) : '—'}</div><div className="help">{calc ? `Le sucre ajoute ${fmtL(calc.r.augmentationL)} (${fmt(calc.k, 4)} L/kg).` : 'Indiquez le volume ou le sucre.'}</div></Group>
      </G>
      <div data-champ="sucre"><G>
        <Field label="Sucre utilisé (produit)"><SI plain value={fo.sucreProduitId || ''} onChange={(v) => set({ sucreProduitId: v, sucreArrivageId: '' })} options={[{ value: '', label: 'À noter dans les ingrédients' }, ...sucres.map((p) => ({ value: p.id, label: p.nom, donnee: true }))]} aria-label="Sucre de la fonte" data-liqueur-sucre="" /></Field>
        <Field label="Lot du fournisseur"><SI plain value={fo.sucreArrivageId || ''} onChange={(v) => set({ sucreArrivageId: v })} options={[{ value: '', label: fo.sucreProduitId ? 'Choisir le lot…' : '—' }, ...lotsSucre.map((x) => ({ value: x.a.id, label: `${x.a.numLot || '?'} · reste ${fmt(x.rest, 2)}`, donnee: true }))]} aria-label="Lot du sucre" data-liqueur-sucre-lot="" /></Field>
      </G>{pSucre && qteSucre != null ? <p className="help" data-liqueur-sucre-ligne="">{`Noté dans les intrants : ${fmt(qteSucre, qteSucre % 1 ? 2 : 0)} ${pSucre.unite} de ${pSucre.nom}.`}</p> : null}</div>
      <CF k="source" group label="Vin de fonte prélevé"><div className="grid2"><PortionSelect db={db} Rd={Rd} value={f.sourcePortionId} onChange={(v) => upd({ sourcePortionId: v, vinAuto: true })} placeholder="Aucun (pas de prélèvement)" /><VI value={f.sourceVolL} onChange={(v) => upd({ sourceVolL: v, vinAuto: false })} placeholder="Volume prélevé (hL)" /></div></CF>
      {qDeclasse ? <Notice tone="warn"><span data-liqueur-declasse="">{`Vin de fonte ${qLabel(qSrc)} : la liqueur et les cuvées qui la reçoivent seront ${qLabel(qSrc)} (revendication la plus basse).`}</span></Notice> : null}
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
