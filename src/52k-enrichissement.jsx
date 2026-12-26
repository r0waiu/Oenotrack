/* ============ ENRICHISSEMENT RELIÉ AUX LIQUEURS (0.110.0-alpha.1) ============
   Dans le formulaire de l'opération « Enrichissement » : TAP avant, TAV visé, méthode (saccharose, liqueur de moût préparée dans la
   cuve, liqueur de chaptalisation stockée en cuve, MCR) ; quantité d'après les tables de chaptalisation, sucre apporté et volume final
   recalculés, modifiables ; « ⤒ Reporter dans la saisie » écrit la quantité dans les intrants ou la liqueur versée ; alertes (zone,
   13 % vol après prise de mousse et 1,12 % de volume par % vol en Champagne). Les valeurs vont dans op.enrichissement. */
const ENRICH_ANCIENNES = { liqueur_mout: 'directe', liqueur_vin: 'liqueur' }; // méthodes du simulateur d'avant (fiche de cuve)
function EnrichissementChamps({ db, Rd, f, upd, lecture }) {
  const e = f.enrichissement && typeof f.enrichissement === 'object' ? f.enrichissement : {}; const p = Rd.portions[f.portionId];
  const ms = e.methodeSaisie || ENRICH_ANCIENNES[e.methode] || e.methode || 'sucre'; const g = chaptalReglages(db);
  const tapAuto = useMemo(() => { if (!p) return null; const t = tapMoyen(db, moyennesPonderees(moutAnalysesCuve(db, Rd, p.contenantId))); if (t != null) return Math.round(t * 100) / 100; const a = liqDerniereValeur(db, p.lotId, 'tap', f.date); return a ? a.v : null; }, [db, Rd, f.portionId, f.date]);
  const tap = hasNum(e.tap) ? e.tap : tapAuto; const tav = hasNum(e.tav) ? e.tav : g.tav;
  const chaps = Object.values(Rd.preps || {}).filter((x) => x.ptype === 'liqueur_chaptal' && (x.remaining > LIQ_RESTE_MIN_L || (f.prepUses || []).some((u) => u.prepId === x.id)));
  const u0 = (f.prepUses || []).find((u) => u && u.prepId); const prepId = ms === 'liqueur' ? (e.prepId || (u0 && u0.prepId) || (chaps[0] || {}).id || '') : '';
  const regions = useMemo(() => (p && profilMulti(db) ? lotRegions(db, Rd, p.lotId) : []), [db, Rd, f.portionId]);
  const calc = p && hasNum(tap) && hasNum(tav) ? enrichCalcul(db, Rd, { volL: p.vol, tap, tav, methode: ms, prepId, titre: ms === 'directe' ? (num(e.titre) || LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout) : ms === 'mcr' ? (num(e.teneur) || liqMcrTeneur(db)) : e.titre, teneur: ms === 'mcr' ? (num(e.teneur) || liqMcrTeneur(db)) : undefined, regions }) : null;
  const alertes = calc ? enrichAlertes(db, Rd, { lotId: p && p.lotId, date: f.date, calc }) : [];
  const set = (patch) => upd({ enrichissement: { ...e, ...patch } });
  // valeurs calculées gardées avec l'opération (registre d'enrichissement)
  useEffect(() => {
    if (!calc || calc.impossible) return; const R3 = (x) => (x == null ? undefined : Math.round(num(x) * 1000) / 1000);
    const v = { tap: num(tap), tav: num(tav), methodeSaisie: ms, methode: ms === 'directe' ? 'liqueur_mout' : ms === 'liqueur' ? calc.methode : ms, source: 'civc', volL: Math.round(calc.volL), volFinalL: Math.round(num(calc.volFinalL)), augmentationL: R3(calc.augmentationL),
      ...(ms === 'sucre' || ms === 'directe' ? { sucreKg: R3(calc.sucreKg) } : {}), ...(ms === 'directe' ? { moutL: R3(calc.moutL), liqueurL: R3(calc.liqueurL), titre: num(e.titre) || LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout, teneur: calc.teneur } : {}),
      ...(ms === 'liqueur' ? { prepId, liqueurL: R3(calc.liqueurL), titre: calc.titre, teneur: calc.teneur } : {}), ...(ms === 'mcr' ? { mcrL: R3(calc.liqueurL), liqueurL: R3(calc.liqueurL), teneur: calc.teneur, sucreMCR: calc.teneur } : {}),
      ...(e.sucreProduitId ? { sucreProduitId: e.sucreProduitId } : {}) };
    const garde = ['tap', 'tav', 'methodeSaisie', 'methode', 'source', 'volL', 'volFinalL', 'augmentationL', 'sucreKg', 'moutL', 'liqueurL', 'titre', 'teneur', 'prepId', 'mcrL', 'sucreMCR', 'sucreProduitId'];
    const avant = {}; garde.forEach((k) => { if (e[k] !== undefined) avant[k] = e[k]; }); const apres = {}; garde.forEach((k) => { if (v[k] !== undefined) apres[k] = v[k]; });
    if (JSON.stringify(avant) !== JSON.stringify(apres)) { const reste = { ...e }; garde.forEach((k) => delete reste[k]); upd({ enrichissement: { ...reste, ...apres } }); }
  }, [calc && calc.volFinalL, calc && calc.sucreKg, calc && calc.liqueurL, ms, prepId, num(tap), num(tav), e.sucreProduitId, e.titre]);
  const prods = ms === 'mcr' ? liqMcrProposes(db) : liqSucresProposes(db); const pr = prods.find((x) => x.id === e.sucreProduitId);
  const qte = (() => { if (!calc || calc.impossible) return null; if (ms === 'liqueur') return calc.liqueurL; if (!pr) return null; if (ms === 'mcr') return calc.liqueurL * (LIQ_UNITES_MCR[String(pr.unite).toLowerCase()] || 1); return calc.sucreKg * (LIQ_UNITES_SUCRE[String(pr.unite).toLowerCase()] || 1); })();
  const reporter = () => {
    if (qte == null) return; const q = String(Math.round(qte * 1000) / 1000).replace('.', ',');
    if (ms === 'liqueur') { const U = (f.prepUses || []).filter((u) => u && u.prepId && u.prepId !== prepId); upd({ prepUses: [{ prepId, volL: String(Math.round(qte * 100) / 100).replace('.', ',') }, ...U] }); return; }
    const L = (f.lignes || []).slice(); const i = L.findIndex((l) => l && l.produitId === pr.id); if (i >= 0) L[i] = { ...L[i], qty: q }; else { const j = L.findIndex((l) => !l || !l.produitId); const ligne = { produitId: pr.id, arrivageId: '', qty: q }; if (j >= 0) L[j] = { ...(L[j] || {}), ...ligne }; else L.push(ligne); } upd({ lignes: L });
  };
  if (!p) return <p className="help" data-enrich="">Choisissez la cuve à enrichir : le calcul de l’enrichissement suivra.</p>;
  return (<div className="rounded-md border border-line p-3 grid gap-2" data-enrich={ms}>
    <div className="font-medium">Enrichissement</div>
    <G n={3}>
      <Field label="TAP avant (% vol)" help={tapAuto != null ? `D’après les analyses : ${fmt(tapAuto, 2)} % vol.` : 'D’après l’analyse du moût.'}><NI value={hasNum(e.tap) ? e.tap : ''} onChange={(v) => set({ tap: v })} placeholder={tapAuto != null ? fmt(tapAuto, 2) : ''} aria-label="TAP avant l’enrichissement" disabled={lecture} data-enrich-tap="" /></Field>
      <Field label="TAV visé (% vol)"><NI value={hasNum(e.tav) ? e.tav : ''} onChange={(v) => set({ tav: v })} placeholder={fmt(g.tav, 1)} aria-label="TAV visé" disabled={lecture} data-enrich-tav="" /></Field>
      <Field label="Méthode"><SI plain value={ms} onChange={(v) => set({ methodeSaisie: v, sucreProduitId: '', ...(v === 'directe' ? { titre: LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout } : {}) })} options={ENRICH_METHODES.map(([v, l]) => ({ value: v, label: l }))} aria-label="Méthode d’enrichissement" disabled={lecture} data-enrich-methode="" /></Field>
    </G>
    <G>
      {ms === 'directe' ? <Field label="Titre de la liqueur (tables)"><SI plain value={String(num(e.titre) || LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout)} onChange={(v) => set({ titre: num(v) })} options={(chaptalMethode('liqueur_mout').titres || []).map((x) => ({ value: String(x.nominal), label: `${fmt(x.nominal, 0)} g/L` }))} aria-label="Titre de la liqueur de moût" disabled={lecture} data-enrich-titre="" /></Field> : null}
      {ms === 'liqueur' ? <Field label="Liqueur de chaptalisation"><SI plain value={prepId} onChange={(v) => set({ prepId: v })} options={[{ value: '', label: chaps.length ? 'Choisir…' : 'Aucune liqueur de chaptalisation disponible' }, ...chaps.map((x) => ({ value: x.id, label: `${x.code} · ${fmtL(x.remaining)}${x.titreGL ? ` · ${fmt(x.titreGL, 0)} g/L` : ''}${x.contenantId ? ` · ${contName(db, x.contenantId)}` : ''}`, donnee: true }))]} aria-label="Liqueur de chaptalisation" disabled={lecture} data-enrich-liqueur="" /></Field> : null}
      {ms === 'mcr' ? <Field label="Sucres du MCR (g/L)"><NI value={hasNum(e.teneur) ? e.teneur : ''} onChange={(v) => set({ teneur: v })} placeholder={String(liqMcrTeneur(db))} aria-label="Sucres du MCR de l’enrichissement" disabled={lecture} /></Field> : null}
      {ms !== 'liqueur' ? <Field label={ms === 'mcr' ? 'MCR (produit)' : 'Sucre (produit)'}><SI plain value={e.sucreProduitId || ''} onChange={(v) => set({ sucreProduitId: v })} options={[{ value: '', label: prods.length ? 'Choisir…' : 'Aucun produit adapté dans les intrants' }, ...prods.map((x) => ({ value: x.id, label: x.nom, donnee: true }))]} aria-label="Produit de l’enrichissement" disabled={lecture} data-enrich-produit="" /></Field> : null}
    </G>
    {!calc ? <p className="help">Indiquez le TAP avant et le TAV visé.</p> : calc.impossible ? <p className="text-sm text-bad" data-enrich-impossible="">{calc.horsTable ? 'Titre absent des tables : choisissez un titre des tables.' : 'Enrichissement impossible avec cette méthode (titre trop bas pour le TAV visé).'}</p>
      : <div className="text-sm grid gap-1" data-enrich-resultat="">
        <div>{`Enrichissement de ${fmt(calc.ecart, 2)} % vol sur ${fmtL(calc.volL)}.`}</div>
        {ms === 'sucre' ? <div data-enrich-quantite="">{`Saccharose : ${fmt(calc.sucreKg, 1)} kg (${fmt(calc.parHL, 3)} kg/hL).`}</div> : null}
        {ms === 'directe' ? <div data-enrich-quantite="">{`Liqueur de moût à ${fmt(num(e.titre) || 600, 0)} g/L : prélever ${fmtL(calc.moutL)} de moût et y dissoudre ${fmt(calc.sucreKg, 1)} kg de saccharose (${fmtL(calc.liqueurL)} de liqueur), puis la réincorporer.`}</div> : null}
        {ms === 'liqueur' || ms === 'mcr' ? <div data-enrich-quantite="">{`${ms === 'mcr' ? 'MCR' : 'Liqueur'} à verser : ${fmtL(calc.liqueurL)} (${fmt(calc.parHL, 2)} L/hL).`}</div> : null}
        <div data-enrich-volume-final="">{ms === 'liqueur' ? `Volume final : ${fmtL(calc.volFinalL)}, liqueur comprise (${fmtL(calc.liqueurL)} versés, dont ${fmtL(calc.augmentationL)} qui comptent comme hausse de volume).` : `Volume final : ${fmtL(calc.volFinalL)} (+ ${fmtL(calc.augmentationL)} par le sucre ou la liqueur).`}</div>
        {lecture || qte == null ? (ms !== 'liqueur' && !pr ? <p className="help">Choisissez le produit pour reporter la quantité dans les intrants.</p> : null) : <div><Btn size="sm" onClick={reporter} data-enrich-reporter="">⤒ Reporter dans la saisie</Btn></div>}
      </div>}
    {alertes.length ? <div data-enrich-alertes={alertes.length}><Notice tone="warn" title="À vérifier"><ul className="list-disc pl-5">{alertes.map((a, i) => <li key={i}>{a}</li>)}</ul></Notice></div> : null}
  </div>);
}
