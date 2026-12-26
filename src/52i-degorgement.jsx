/* ============ DÉGORGEMENT DÉTAILLÉ ET TRANSVASAGE (0.104.0-alpha.1 — audit des opérations, lot 6, seconde partie) ============
   Champs ajoutés au formulaire du dégorgement : bouteilles écartées par motif (DegEcartees), liqueur d'expédition par bouteille
   (DegLiqueur : dose ⇄ mL par bouteille, volume total reporté dans la liqueur utilisée), flacons remplis d'un transvasage
   (TransvasageChamps : formats d'arrivée, heure, température, contre-pression, règle du cahier des charges). Moteur : 16jg. */
const degNb = (v) => fmt(v, Math.abs(num(v) * 10 - Math.round(num(v) * 10)) > 1e-6 ? 2 : num(v) % 1 ? 1 : 0); // nombre sans décimales inutiles (10 mL, 12,5 mL)
const degTxt = (v, n) => (hasNum(v) ? String(Math.round(num(v) * (10 ** n)) / (10 ** n)).replace('.', ',') : '');

function DegEcartees({ f, upd, lecture }) {
  const E = Array.isArray(f.ecartees) ? f.ecartees : []; const set = (i, p) => upd({ ecartees: E.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const tot = sum(E, (x) => num(x.nb)); const pris = num(f.nb) + tot;
  return (<div className="grid gap-2" data-deg-ecartees={tot} data-champ="ecartees">
    <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Flacons écartés</span>{lecture ? null : <Btn size="sm" onClick={() => upd({ ecartees: [...E, { motif: '', nb: '', precision: '' }] })} title="Flacons sortis du stock sans entrer dans le lot fini" data-deg-ecart-ajouter="">＋ Motif</Btn>}</div>
    {!E.length ? <p className="help" data-deg-ecartees-aide="">Couleuses, flacons sans pression, cols abîmés, flacons cassés au dégorgement : ils sortent du stock sans entrer dans le lot fini.</p> : null}
    {E.map((x, i) => (<div key={i} className="flex flex-wrap items-end gap-2" data-deg-ecart={i}>
      <span data-champ={`ecartees.${i}.motif`} style={{ minWidth: 220 }}><SI plain value={x.motif || ''} onChange={(v) => set(i, { motif: v })} options={[{ value: '', label: 'Motif…' }, ...BT_ECART_MOTIFS.map((m) => ({ value: m.id, label: m.label }))]} aria-label={`Motif des flacons écartés ${i + 1}`} disabled={lecture} /></span>
      <span data-champ={`ecartees.${i}.nb`} style={{ width: 130 }}><NI entier value={x.nb} onChange={(v) => set(i, { nb: v })} placeholder="bouteilles" aria-label={`Flacons écartés ${i + 1}`} disabled={lecture} /></span>
      {x.motif === 'autre' ? <span data-champ={`ecartees.${i}.precision`} style={{ minWidth: 200, flex: '1 1 200px' }}><TI value={x.precision || ''} onChange={(v) => set(i, { precision: v })} placeholder="Précisez le motif" aria-label={`Précision du motif ${i + 1}`} disabled={lecture} /></span> : null}
      {lecture ? null : <Btn size="sm" kind="ghost" onClick={() => upd({ ecartees: E.filter((y, k) => k !== i) })} aria-label={`Retirer le motif ${i + 1}`}>✕</Btn>}
    </div>))}
    {tot > 0 ? <p className="text-sm text-ink2" data-deg-ecart-total="">{`${fmt(pris)} flacons pris sur lattes : ${fmt(num(f.nb))} dégorgés, ${fmt(tot)} écartés (${fmt(pris > 0 ? tot / pris * 100 : 0, 1)} %).`}</p> : null}
  </div>);
}

// liqueur d'expédition par bouteille : dose (g/L) ⇄ mL par bouteille d'après le titre de la liqueur ; volume total à reporter
function DegLiqueur({ db, Rd, f, upd, lecture }) {
  const t = (Rd.tir || {})[f.sourceLotId]; const tv = (f.sousType || '') === TRANSVASAGE_SOUS_TYPE; const u0 = (f.prepUses || []).find((u) => u && u.prepId); const connu = u0 ? degLiqueurTitre(db, u0.prepId) : null;
  const titre = hasNum(f.liqueurTitre) ? num(f.liqueurTitre) : connu; const cL = t ? tirFormatL(t, tirFormatDe(t, f.format), undefined, (Rd.tirVol || {})[f.sourceLotId]) : 0.75;
  const TF = tv ? ((f.transvasage || {}).formats || []).filter((x) => num(x.nb) > 0) : []; 
  const resA = f.sourceLotId ? liqDerniereValeur(db, f.sourceLotId, 'sucres', f.date) : null; const res = hasNum(f.liqueurResiduel) ? num(f.liqueurResiduel) : null; // 0.110.0-alpha.1 : sucre résiduel du vin
  const c = degLiqueurCalcul({ doseGL: f.dosageGL, mlCol: tv ? '' : f.liqueurMl, titreGL: titre, contenanceL: cL, nb: f.nb, residuelGL: res });
  const dg = !tv && f.sourceLotId ? liqDegorgement(db, Rd, { lotId: f.sourceLotId, prepId: u0 && u0.prepId, titreGL: titre, doseGL: f.dosageGL, residuelGL: res, mlCol: f.liqueurMl, contenanceL: cL, date: f.date }) : null;
  const totalL = tv ? transvasageLiqueur(TF, { titreGL: titre, doseGL: f.dosageGL }).totalL : c.totalL; // 0.181.0-alpha.1 : volume propre à un format d'arrivée
  const doseDeMl = !tv && titre > 0 && hasNum(f.liqueurMl) ? degDoseFinale(f.liqueurMl, titre, cL, res) : null; const ecart = doseDeMl != null && hasNum(f.dosageGL) && Math.abs(doseDeMl - num(f.dosageGL)) > 0.2;
  const reporter = () => { const U = (f.prepUses || []).slice(); const i = U.findIndex((u) => u && u.prepId); if (i < 0 || totalL == null) return; U[i] = { ...U[i], volL: degTxt(totalL, 2) }; upd({ prepUses: U }); };
  return (<div className="grid gap-2" data-deg-liqueur="">
    <div className="lbl" style={{ margin: 0 }}>Liqueur par flacon</div>
    {tv ? null : <DegMentionVisee db={db} f={f} upd={upd} lecture={lecture} />}
    <G n={tv ? 2 : 4}>
      <Field label="Titre de la liqueur (g/L)" champ="liqueurTitre" help={connu && !hasNum(f.liqueurTitre) ? `Titre de la liqueur choisie : ${fmt(connu)} g/L.` : ''}><NI value={f.liqueurTitre || ''} onChange={(v) => upd({ liqueurTitre: v })} placeholder={connu ? fmt(connu) : 'ex. 600'} aria-label="Titre de la liqueur" disabled={lecture} data-deg-titre="" /></Field>
      {tv ? null : <Field label="Liqueur par flacon (mL)" champ="liqueurMl" help="Facultatif : calculé d’après le dosage si vous le laissez vide."><NI value={f.liqueurMl || ''} onChange={(v) => upd({ liqueurMl: v })} placeholder={c.deduit === 'ml' && c.mlCol != null ? degNb(c.mlCol) : ''} aria-label="Liqueur par flacon" disabled={lecture} data-deg-ml="" /></Field>}
      {tv ? null : <Field label="Sucre résiduel du vin (g/L)" champ="liqueurResiduel" help={resA ? `Dernière analyse (${fmtDate(resA.date)}) : ${fmt(resA.v, resA.v % 1 ? 1 : 0)} g/L ; la liqueur n’apporte que la différence.` : 'Facultatif : la liqueur n’apporte que la différence avec le dosage.'}><NI value={f.liqueurResiduel || ''} onChange={(v) => upd({ liqueurResiduel: v })} placeholder={resA ? fmt(resA.v, resA.v % 1 ? 1 : 0) : ''} aria-label="Sucre résiduel du vin" disabled={lecture} data-deg-residuel="" /></Field>}
      <div className="flex items-end">{lecture || totalL == null ? null : <Btn size="sm" onClick={reporter} disabled={!u0} title={u0 ? 'Écrit ce volume dans « Liqueur d’expédition utilisée »' : 'Choisissez d’abord la liqueur d’expédition utilisée'} data-deg-liqueur-reporter="">⤒ Reporter le volume</Btn>}</div>
    </G>
    {!(titre > 0) ? <p className="help" data-deg-liqueur-aide="">Avec le titre de la liqueur, le dosage donne le volume de liqueur par flacon et le volume total à préparer.</p>
      : tv ? (totalL != null ? <p className="text-sm" data-deg-liqueur-calcul="">{`Soit ${degNb(totalL)} L de liqueur pour les flacons remplis.`}</p> : <p className="help">Indiquez le dosage et les flacons remplis pour calculer le volume de liqueur.</p>)
        : c.deduit === 'ml' && c.mlCol != null ? <p className="text-sm" data-deg-liqueur-calcul="">{c.totalL != null ? `Soit ${degNb(c.mlCol)} mL de liqueur par flacon, ${degNb(c.totalL)} L pour ${fmt(num(f.nb))} flacons.` : `Soit ${degNb(c.mlCol)} mL de liqueur par flacon.`}</p>
          : c.deduit === 'dose' && c.doseGL != null ? <p className="text-sm" data-deg-liqueur-calcul="">{`Soit un dosage de ${degNb(c.doseGL)} g/L.`}{lecture ? null : <>{' '}<Btn size="sm" onClick={() => upd({ dosageGL: degTxt(c.doseGL, 1) })} data-deg-dose-reporter="">Reporter le dosage</Btn></>}</p>
            : ecart ? <p className="text-sm text-warn" data-deg-liqueur-ecart="">{`⚠ Le dosage saisi et le volume par flacon ne concordent pas : ${degNb(num(f.liqueurMl))} mL donnent ${degNb(doseDeMl)} g/L.`}</p>
              : c.totalL != null ? <p className="text-sm" data-deg-liqueur-calcul="">{`Soit ${degNb(c.totalL)} L de liqueur pour ${fmt(num(f.nb))} flacons.`}</p> : null}
    {!lecture && resA && !hasNum(f.liqueurResiduel) ? <p className="help"><Btn size="sm" onClick={() => upd({ liqueurResiduel: String(resA.v).replace('.', ',') })} data-deg-residuel-reprendre="">{`Reprendre ${fmt(resA.v, resA.v % 1 ? 1 : 0)} g/L de l’analyse`}</Btn></p> : null}
    {dg && dg.mention ? <p className="text-sm" data-deg-mention={dg.mention.id}>{dg.mentionsVoisines.length ? `Mention proposée : ${dg.mention.label} ; à 3 g/L près (tolérance de l’étiquetage), l’analyse peut aussi relever de : ${dg.mentionsVoisines.join(', ')}.` : `Mention proposée : ${dg.mention.label}.`}</p> : null}
    {dg && (dg.deltaTav != null || dg.so2Apres != null || dg.so2Liqueur) ? <p className="text-sm text-ink2" data-deg-liqueur-effets="">{[dg.deltaTav != null ? `TAV : ${dg.deltaTav >= 0 ? '+' : '−'} ${fmt(Math.abs(dg.deltaTav), 2)} % vol` : '', dg.so2Apres != null ? `SO₂ total prévu : ${fmt(dg.so2Apres, 0)} mg/L` : dg.so2Liqueur ? `SO₂ de la liqueur : ${fmt(dg.so2Liqueur.v, 0)} mg/L` : '', dg.champagne && dg.volAutorisePct != null && dg.sucreVolPct != null ? `volume ajouté par la liqueur, hors vin ${fmt(dg.sucreVolPct, 2)} % (autorisé ${fmt(dg.volAutorisePct, 2)} %)` : ''].filter(Boolean).join(' · ')}</p> : null}
    {dg && dg.so2Plafond ? <p className="text-sm text-ink2" data-deg-so2-plafond={dg.so2Plafond.valeur}>{dg.so2Plafond.sucres != null ? `Plafond de SO₂ total pour un vin à ${fmt(dg.so2Plafond.sucres, dg.so2Plafond.sucres % 1 ? 1 : 0)} g/L de sucre : ${fmt(dg.so2Plafond.valeur, 0)} mg/L (${liqSo2PlafondTexte(dg.so2Plafond)}).` : `Plafond de SO₂ total : ${fmt(dg.so2Plafond.valeur, 0)} mg/L (${liqSo2PlafondTexte(dg.so2Plafond)}).`}</p> : null}
    {dg && dg.alertes.length ? <div data-deg-liqueur-alertes={dg.alertes.length}><Notice tone="warn" title="À vérifier"><ul className="list-disc pl-5">{dg.alertes.map((a, i) => <li key={i}>{a}</li>)}</ul></Notice></div> : null}
  </div>);
}

// 0.111.0-alpha.1 : mention visée → dosage proposé (dose réglée pour l'équipe, Paramètres › Calculs œnologiques) ; f.mentionVisee jamais gardé
function DegMentionVisee({ db, f, upd, lecture }) {
  const id = f.mentionVisee || ''; const d = id ? liqDosagePropose(db, id) : null;
  const choisir = (v) => { const g = v ? liqDosagePropose(db, v) : null; upd({ mentionVisee: v, ...(g != null ? { dosageGL: degTxt(g, 1) } : {}) }); };
  return (<div className="flex flex-wrap items-end gap-2" data-deg-mention-visee-bloc="">
    <Field label="Mention visée" className="w-56" help={id && d != null ? `Dosage proposé : ${degNb(d)} g/L (${liqDosageTexte(id)}), réglé dans Paramètres › Calculs œnologiques.` : 'Facultatif : propose le dosage réglé pour cette mention.'}>
      <SI plain value={id} onChange={choisir} options={[{ value: '', label: 'Choisir…' }, ...EFF_DOSAGES.map((m) => ({ value: m.id, label: m.label }))]} aria-label="Mention visée" disabled={lecture} data-deg-mention-visee="" /></Field>
  </div>);
}

// transvasage : flacons remplis, conditions de l'opération, règle du cahier des charges
const TRANSVASAGE_FORM_VIDE = () => ({ formats: [{ format: 'quart', nb: '' }], heure: '', tempC: '', pressionBar: '', gaz: '', declarationId: '' });
function TransvasageChamps({ db, Rd, f, upd, lecture }) {
  const T = f.transvasage || TRANSVASAGE_FORM_VIDE(); const set = (p) => upd({ transvasage: { ...T, ...p } }); const F = T.formats && T.formats.length ? T.formats : [{ format: 'quart', nb: '' }];
  const setF = (i, p) => set({ formats: F.map((x, k) => (k === i ? { ...x, ...p } : x)) }); const Lde = (x) => num((tirageFormat(x.format) || {}).L);
  const t = (Rd.tir || {})[f.sourceLotId]; const Ls = t ? tirFormatL(t, tirFormatDe(t, f.format), undefined, (Rd.tirVol || {})[f.sourceLotId]) : 0.75;
  const avant = num(f.nb) * Ls; const liq = sum((f.prepUses || []).filter((u) => u && u.prepId), (u) => num(u.volL)); const apres = sum(F, (x) => num(x.nb) * Lde(x));
  const rg = f.sourceLotId ? transvasageRegle(db, Rd, [f.sourceLotId]) : null; const al = f.sourceLotId ? transvasageAlertes(db, Rd, f.sourceLotId, F.map((x) => ({ ...x, L: Lde(x) })), T.tempC) : [];
  const u0 = (f.prepUses || []).find((u) => u && u.prepId); const titre = hasNum(f.liqueurTitre) ? num(f.liqueurTitre) : u0 ? degLiqueurTitre(db, u0.prepId) : null; const LQ = transvasageLiqueur(F, { titreGL: titre, doseGL: f.dosageGL }).lignes; const aLiq = titre > 0 || F.some((x) => hasNum(x.mlCol)); // 0.181.0-alpha.1
  const pris = new Set(F.map((x) => x.format)); const libre = TIRAGE_FORMATS.find((x) => !x.mise && !pris.has(x.id));
  return (<div className="rounded-md border border-line p-3 grid gap-3" data-transvasage="">
    <div className="grid gap-2" data-champ="transvasage.formats">
      <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Flacons remplis</span>{lecture || !libre || F.length >= TRANSVASAGE_FORMATS_MAX ? null : <Btn size="sm" onClick={() => set({ formats: [...F, { format: libre.id, nb: '' }] })} data-transvasage-format-ajouter="">＋ Format</Btn>}</div>
      {F.map((x, i) => (<div key={i} className="flex flex-wrap items-end gap-2" data-transvasage-format={i}>
        <span data-champ={`transvasage.formats.${i}.format`} style={{ minWidth: 200 }}><SI plain value={x.format} onChange={(v) => setF(i, { format: v })} options={TIRAGE_FORMATS.filter((y) => !y.mise || y.id === x.format).map((y) => ({ value: y.id, label: y.label }))} aria-label={`Format des flacons ${i + 1}`} disabled={lecture} /></span>
        <span data-champ={`transvasage.formats.${i}.nb`} style={{ width: 130 }}><NI entier value={x.nb} onChange={(v) => setF(i, { nb: v })} placeholder="flacons" aria-label={`Flacons remplis ${i + 1}`} disabled={lecture} data-transvasage-nb={i} /></span>
        {aLiq ? <Field label="Liqueur par flacon (mL)" champ={`transvasage.formats.${i}.mlCol`} className="w-40"><NI value={x.mlCol || ''} onChange={(v) => setF(i, { mlCol: v })} placeholder={!LQ[i].saisi && LQ[i].mlCol != null ? degNb(LQ[i].mlCol) : ''} aria-label={`Liqueur par flacon, format ${i + 1}`} disabled={lecture} data-transvasage-ml={i} /></Field> : null}
        {LQ[i].ecart ? <span className="text-sm text-warn" data-transvasage-dose={i}>{`⚠ donne ${degNb(LQ[i].doseGL)} g/L`}</span> : null}
        {F.length > 1 && !lecture ? <Btn size="sm" kind="ghost" onClick={() => set({ formats: F.filter((y, k) => k !== i) })} aria-label={`Retirer le format ${i + 1}`}>✕</Btn> : null}
      </div>))}
      <p className="text-sm text-ink2" data-transvasage-volumes="">{avant > 0 && apres > 0 ? `Flacons vidés : ${fmtL(avant)} · flacons remplis : ${fmtL(apres)} · écart : ${fmtL(avant + liq - apres)}.` : `Flacons vidés : ${fmtL(avant)} · flacons remplis : ${fmtL(apres)}.`}</p>
    </div>
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
      <Field label="Heure du début" champ="transvasage.heure"><TI value={T.heure || ''} onChange={(v) => set({ heure: v })} placeholder="08:30" aria-label="Heure du début du transvasage" disabled={lecture} /></Field>
      <Field label="Température de remplissage (°C)" champ="transvasage.tempC"><NI value={T.tempC || ''} onChange={(v) => set({ tempC: v })} aria-label="Température de remplissage" disabled={lecture} data-transvasage-temp="" /></Field>
      <Field label="Contre-pression (bar)" champ="transvasage.pressionBar"><NI value={T.pressionBar || ''} onChange={(v) => set({ pressionBar: v })} aria-label="Contre-pression" disabled={lecture} /></Field>
      <Field label="Gaz de contre-pression"><TI value={T.gaz || ''} onChange={(v) => set({ gaz: v })} placeholder="azote, CO₂…" aria-label="Gaz de contre-pression" disabled={lecture} /></Field>
    </div>
    {rg && rg.regles.length ? <div className="text-sm text-ink2" data-transvasage-regle={rg.decl ? 'declaration' : 'formats'}>{rg.regles.map((x) => <p key={x.refId}>{transvasageBornesTexte(x.label, x.r)}</p>)}
      {rg.decl ? <p data-transvasage-declaration="">Déclaration de transvasement à adresser à l’organisme de défense et de gestion au plus tard 48 heures après la fin de l’opération ; registre de transvasement à tenir.</p> : null}</div>
      : rg && rg.appellations.length ? <p className="help" data-transvasage-regle="aucune">Aucune règle de transvasement relevée pour cette appellation : vérifiez son cahier des charges.</p> : null}
    {al.length ? <Notice tone="warn"><ul className="space-y-1" data-transvasage-alertes={al.length}>{al.map((a, i) => <li key={i} data-transvasage-alerte={a.type}>{a.msg}</li>)}</ul></Notice> : null}
  </div>);
}
