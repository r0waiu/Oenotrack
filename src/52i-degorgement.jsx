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
    <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Bouteilles écartées</span>{lecture ? null : <Btn size="sm" onClick={() => upd({ ecartees: [...E, { motif: '', nb: '', precision: '' }] })} title="Bouteilles sorties du stock sans entrer dans le lot fini" data-deg-ecart-ajouter="">＋ Motif</Btn>}</div>
    {!E.length ? <p className="help" data-deg-ecartees-aide="">Couleuses, bouteilles sans pression, cols abîmés, bouteilles cassées au dégorgement : elles sortent du stock sans entrer dans le lot fini.</p> : null}
    {E.map((x, i) => (<div key={i} className="flex flex-wrap items-end gap-2" data-deg-ecart={i}>
      <span data-champ={`ecartees.${i}.motif`} style={{ minWidth: 220 }}><SI plain value={x.motif || ''} onChange={(v) => set(i, { motif: v })} options={[{ value: '', label: 'Motif…' }, ...BT_ECART_MOTIFS.map((m) => ({ value: m.id, label: m.label }))]} aria-label={`Motif des bouteilles écartées ${i + 1}`} disabled={lecture} /></span>
      <span data-champ={`ecartees.${i}.nb`} style={{ width: 130 }}><NI value={x.nb} onChange={(v) => set(i, { nb: v })} placeholder="bouteilles" aria-label={`Bouteilles écartées ${i + 1}`} disabled={lecture} /></span>
      {x.motif === 'autre' ? <span data-champ={`ecartees.${i}.precision`} style={{ minWidth: 200, flex: '1 1 200px' }}><TI value={x.precision || ''} onChange={(v) => set(i, { precision: v })} placeholder="Précisez le motif" aria-label={`Précision du motif ${i + 1}`} disabled={lecture} /></span> : null}
      {lecture ? null : <Btn size="sm" kind="ghost" onClick={() => upd({ ecartees: E.filter((y, k) => k !== i) })} aria-label={`Retirer le motif ${i + 1}`}>✕</Btn>}
    </div>))}
    {tot > 0 ? <p className="text-sm text-ink2" data-deg-ecart-total="">{`${fmt(pris)} bouteilles prises sur lattes : ${fmt(num(f.nb))} dégorgées, ${fmt(tot)} écartées (${fmt(pris > 0 ? tot / pris * 100 : 0, 1)} %).`}</p> : null}
  </div>);
}

// liqueur d'expédition par bouteille : dose (g/L) ⇄ mL par bouteille d'après le titre de la liqueur ; volume total à reporter
function DegLiqueur({ db, Rd, f, upd, lecture }) {
  const t = (Rd.tir || {})[f.sourceLotId]; const tv = (f.sousType || '') === TRANSVASAGE_SOUS_TYPE; const u0 = (f.prepUses || []).find((u) => u && u.prepId); const connu = u0 ? degLiqueurTitre(db, u0.prepId) : null;
  const titre = hasNum(f.liqueurTitre) ? num(f.liqueurTitre) : connu; const cL = t ? tirFormatL(t, tirFormatDe(t, f.format), undefined, (Rd.tirVol || {})[f.sourceLotId]) : 0.75;
  const TF = tv ? ((f.transvasage || {}).formats || []).filter((x) => num(x.nb) > 0) : []; const volTv = sum(TF, (x) => num(x.nb) * num((tirageFormat(x.format) || {}).L));
  const c = degLiqueurCalcul({ doseGL: f.dosageGL, mlCol: tv ? '' : f.liqueurMl, titreGL: titre, contenanceL: cL, nb: f.nb });
  const totalL = tv ? (titre > 0 && hasNum(f.dosageGL) && volTv > 0 ? Math.round(num(f.dosageGL) * volTv / titre * 1000) / 1000 : null) : c.totalL;
  const doseDeMl = !tv && titre > 0 && hasNum(f.liqueurMl) ? degLiqueurDose(f.liqueurMl, titre, cL) : null; const ecart = doseDeMl != null && hasNum(f.dosageGL) && Math.abs(doseDeMl - num(f.dosageGL)) > 0.2;
  const reporter = () => { const U = (f.prepUses || []).slice(); const i = U.findIndex((u) => u && u.prepId); if (i < 0 || totalL == null) return; U[i] = { ...U[i], volL: degTxt(totalL, 2) }; upd({ prepUses: U }); };
  return (<div className="grid gap-2" data-deg-liqueur="">
    <div className="lbl" style={{ margin: 0 }}>Liqueur par bouteille</div>
    <G n={tv ? 2 : 3}>
      <Field label="Titre de la liqueur (g/L)" champ="liqueurTitre" help={connu && !hasNum(f.liqueurTitre) ? `Titre de la liqueur choisie : ${fmt(connu)} g/L.` : ''}><NI value={f.liqueurTitre || ''} onChange={(v) => upd({ liqueurTitre: v })} placeholder={connu ? fmt(connu) : 'ex. 600'} aria-label="Titre de la liqueur" disabled={lecture} data-deg-titre="" /></Field>
      {tv ? null : <Field label="Liqueur par bouteille (mL)" champ="liqueurMl" help="Facultatif : calculé d’après le dosage si vous le laissez vide."><NI value={f.liqueurMl || ''} onChange={(v) => upd({ liqueurMl: v })} placeholder={c.deduit === 'ml' && c.mlCol != null ? degNb(c.mlCol) : ''} aria-label="Liqueur par bouteille" disabled={lecture} data-deg-ml="" /></Field>}
      <div className="flex items-end">{lecture || totalL == null ? null : <Btn size="sm" onClick={reporter} disabled={!u0} title={u0 ? 'Écrit ce volume dans « Liqueur d’expédition utilisée »' : 'Choisissez d’abord la liqueur d’expédition utilisée'} data-deg-liqueur-reporter="">⤒ Reporter le volume</Btn>}</div>
    </G>
    {!(titre > 0) ? <p className="help" data-deg-liqueur-aide="">Avec le titre de la liqueur, le dosage donne le volume de liqueur par bouteille et le volume total à préparer.</p>
      : tv ? (totalL != null ? <p className="text-sm" data-deg-liqueur-calcul="">{`Soit ${degNb(totalL)} L de liqueur pour les flacons remplis.`}</p> : <p className="help">Indiquez le dosage et les flacons remplis pour calculer le volume de liqueur.</p>)
        : c.deduit === 'ml' && c.mlCol != null ? <p className="text-sm" data-deg-liqueur-calcul="">{c.totalL != null ? `Soit ${degNb(c.mlCol)} mL de liqueur par bouteille, ${degNb(c.totalL)} L pour ${fmt(num(f.nb))} bouteilles.` : `Soit ${degNb(c.mlCol)} mL de liqueur par bouteille.`}</p>
          : c.deduit === 'dose' && c.doseGL != null ? <p className="text-sm" data-deg-liqueur-calcul="">{`Soit un dosage de ${degNb(c.doseGL)} g/L.`}{lecture ? null : <>{' '}<Btn size="sm" onClick={() => upd({ dosageGL: degTxt(c.doseGL, 1) })} data-deg-dose-reporter="">Reporter le dosage</Btn></>}</p>
            : ecart ? <p className="text-sm text-warn" data-deg-liqueur-ecart="">{`⚠ Le dosage saisi et le volume par bouteille ne concordent pas : ${degNb(num(f.liqueurMl))} mL donnent ${degNb(doseDeMl)} g/L.`}</p>
              : c.totalL != null ? <p className="text-sm" data-deg-liqueur-calcul="">{`Soit ${degNb(c.totalL)} L de liqueur pour ${fmt(num(f.nb))} bouteilles.`}</p> : null}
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
  const pris = new Set(F.map((x) => x.format)); const libre = TIRAGE_FORMATS.find((x) => !x.mise && !pris.has(x.id));
  return (<div className="rounded-md border border-line p-3 grid gap-3" data-transvasage="">
    <div className="grid gap-2" data-champ="transvasage.formats">
      <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Flacons remplis</span>{lecture || !libre || F.length >= TRANSVASAGE_FORMATS_MAX ? null : <Btn size="sm" onClick={() => set({ formats: [...F, { format: libre.id, nb: '' }] })} data-transvasage-format-ajouter="">＋ Format</Btn>}</div>
      {F.map((x, i) => (<div key={i} className="flex flex-wrap items-end gap-2" data-transvasage-format={i}>
        <span data-champ={`transvasage.formats.${i}.format`} style={{ minWidth: 200 }}><SI plain value={x.format} onChange={(v) => setF(i, { format: v })} options={TIRAGE_FORMATS.filter((y) => !y.mise || y.id === x.format).map((y) => ({ value: y.id, label: y.label }))} aria-label={`Format des flacons ${i + 1}`} disabled={lecture} /></span>
        <span data-champ={`transvasage.formats.${i}.nb`} style={{ width: 130 }}><NI value={x.nb} onChange={(v) => setF(i, { nb: v })} placeholder="flacons" aria-label={`Flacons remplis ${i + 1}`} disabled={lecture} data-transvasage-nb={i} /></span>
        {F.length > 1 && !lecture ? <Btn size="sm" kind="ghost" onClick={() => set({ formats: F.filter((y, k) => k !== i) })} aria-label={`Retirer le format ${i + 1}`}>✕</Btn> : null}
      </div>))}
      <p className="text-sm text-ink2" data-transvasage-volumes="">{avant > 0 && apres > 0 ? `Bouteilles vidées : ${fmtL(avant)} · flacons remplis : ${fmtL(apres)} · écart : ${fmtL(avant + liq - apres)}.` : `Bouteilles vidées : ${fmtL(avant)} · flacons remplis : ${fmtL(apres)}.`}</p>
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
