/* ============ BOUTEILLES : champs des étapes de cave, des sorties et du dégorgement ; plusieurs lots en une saisie (0.103.0-alpha.1) ============
   Lot 6 de l'audit des opérations. Moteur : 16jf-bouteilles.js (tas de bouteilles par format, état et emplacement ; emplacements en
   arborescence). Les champs restent facultatifs : sans nombre, l'étape porte sur toutes les bouteilles du lot, comme avant. */

// choix d'un emplacement de cave (arborescence à plat, chemin complet) ; vide = « Indifférent » ou « Inchangé » ; sans = « Sans emplacement »
function PlaceSelect({ value, onChange, vide, sans, disabled, ...rest }) {
  const { db } = useApp();
  const opts = useMemo(() => [{ value: '', label: vide || 'Indifférent' }, ...(sans ? [{ value: BT_SANS_PLACE, label: 'Sans emplacement' }] : []), ...emplacementsOptions(db, value && value !== BT_SANS_PLACE ? value : '').map((o) => ({ value: o.value, label: o.label }))], [db, value, vide, sans]);
  return <SI value={value || ''} onChange={onChange} options={opts} disabled={disabled} {...rest} />;
}
// bouteilles d'un lot par état et par emplacement (résumé d'une ligne)
function BtStock({ db, t, court }) {
  const S = btParStade(db, t); const P = btParPlace(db, t).filter((x) => x.place);
  if (!t || !(t.nb > 0)) return null;
  return (<span className="flex flex-wrap items-center gap-1 text-sm" data-bt-stock={t.lotId}>
    {S.map((x) => <Chip key={x.stade || '-'}><span className="num">{fmt(x.nb)}</span>{' '}<span translate="no">{stadeCourt(db, x.stade) || 'bouteilles'}</span></Chip>)}
    {court ? null : P.map((x) => <Chip key={x.place}><span>📍 </span><span translate="no">{x.chemin || 'Emplacement retiré'}</span>{' : '}<span className="num">{fmt(x.nb)}</span></Chip>)}
  </span>);
}
// options « état d'origine » et « emplacement d'origine » d'un lot (seulement ce que le lot contient)
const btOptionsStade = (db, t, vide) => [{ value: '', label: vide || 'Indifférent' }, ...btParStade(db, t).map((x) => ({ value: x.stade, label: `${stadeLabel(db, x.stade) || x.stade} · ${fmt(x.nb)}` }))];
const btOptionsPlace = (db, t) => [{ value: '', label: 'Indifférent' }, ...btParPlace(db, t).map((x) => ({ value: x.place || BT_SANS_PLACE, label: `${x.place ? x.chemin || 'Emplacement retiré' : 'Sans emplacement'} · ${fmt(x.nb)}` }))];
const btOptionsFormat = (t) => tirRestants(t).map((x) => ({ value: x.format, label: `${(tirageFormat(x.format) || {}).label || 'Autre format'} · ${fmt(x.nb)}` }));

/* champs « bouteilles » d'un formulaire : avec = { nb, format, deStade, dePlace, versPlace } (ceux que ce formulaire n'a pas déjà) */
function BtChamps({ db, Rd, type, f, upd, avec, lecture }) {
  const lotId = f[btLotChamp(type)]; const t = lotId ? Rd.tir[lotId] : null; if (!t || !(t.nb > 0)) return null;
  const A = avec || {}; const nS = btParStade(db, t).length; const P = btParPlace(db, t); const nP = P.length > 1 || P.some((x) => x.place); const nF = tirRestants(t).length; const aPlaces = emplacements(db).some((e) => !e.masque);
  const dispo = btDispo(t, btFiltreOp(f, type === 'etape' && f.newStade && !f.deStade ? { sauf: f.newStade } : {}));
  return (<div className="grid gap-2" data-bt-champs={lotId}>
    <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Bouteilles du lot</span><BtStock db={db} t={t} /></div>
    <div className="grid2">
      {A.nb ? <Field label="Nombre de bouteilles" help={`Laisser vide : toutes les bouteilles concernées (${fmt(dispo)}).`} champ="nb"><NI value={f.nb || ''} onChange={(v) => upd({ nb: v })} placeholder="toutes" disabled={lecture} data-bt-nb="" /></Field> : null}
      {A.format && nF > 1 ? <Field label="Format des bouteilles" champ="format"><SI plain value={f.format || ''} onChange={(v) => upd({ format: v })} options={[{ value: '', label: 'Tous les formats' }, ...btOptionsFormat(t)]} disabled={lecture} data-bt-format="" /></Field> : null}
      {A.deStade && nS > 1 ? <Field label="État des bouteilles" help="Seulement s’il faut préciser : sinon les bouteilles les moins avancées sont prises d’abord." champ="deStade"><SI plain value={f.deStade || ''} onChange={(v) => upd({ deStade: v })} options={btOptionsStade(db, t)} disabled={lecture} data-bt-de-stade="" /></Field> : null}
      {A.dePlace && nP ? <Field label="Emplacement d’origine" champ="dePlace"><SI plain value={f.dePlace || ''} onChange={(v) => upd({ dePlace: v })} options={btOptionsPlace(db, t)} disabled={lecture} data-bt-de-place="" /></Field> : null}
      {A.versPlace && aPlaces ? <Field label="Emplacement de destination" help="Facultatif : les bouteilles concernées y sont rangées." champ="versPlace"><PlaceSelect value={f.versPlace || ''} onChange={(v) => upd({ versPlace: v })} vide="Inchangé" sans disabled={lecture} placeholder="Emplacement…" data-bt-vers-place="" /></Field> : null}
    </div>
    {A.versPlace && !aPlaces ? <p className="help" data-bt-sans-emplacement="">Pour ranger les bouteilles dans la cave (cave, galerie, travée, pile), créez vos emplacements dans Cave › Emplacements.</p> : null}
  </div>);
}

/* autres lots de la même saisie (étapes de cave, sorties de bouteilles) : une opération par lot, enregistrées ensemble */
function BtAutres({ db, Rd, type, f, setF, lignesB, sim, lecture, principalKo, versPlace }) {
  const M = Array.isArray(f.btLots) ? f.btLots : []; const nb = btRemplies(f).length; const champ = btLotChamp(type);
  const maj = (cle, patch) => setF((x) => ({ ...x, btLots: (Array.isArray(x.btLots) ? x.btLots : []).map((m) => (m.cle === cle ? { ...m, ...patch } : m)) }));
  const ajouter = () => setF((x) => ({ ...x, btLots: [...(Array.isArray(x.btLots) ? x.btLots : []), btLigneVide()].slice(0, BT_MULTI_MAX) }));
  const retirer = (cle) => setF((x) => ({ ...x, btLots: (x.btLots || []).filter((m) => m.cle !== cle) }));
  const lots = btLots(Rd).sort((a, b) => frCompareNum((Rd.lots[a.lotId] || {}).code, (Rd.lots[b.lotId] || {}).code));
  const optLots = () => lots.map((t) => ({ value: t.lotId, label: `${(Rd.lots[t.lotId] || {}).code || ''} · ${fmt(t.nb)} bouteilles` }));
  const aPlaces = emplacements(db).some((e) => !e.masque);
  return (
    <div className="grid gap-2" data-bt-autres={nb} data-champ="btLots">
      <div className="flex flex-wrap items-center gap-2">
        <span className="lbl" style={{ margin: 0 }}>Autres lots{nb ? <span className="num"> ({nb})</span> : null}</span>
        {lecture ? null : <Btn size="sm" onClick={ajouter} title="La même opération sur un autre lot de bouteilles, enregistrée en même temps" data-bt-autre-ajouter="">＋ Autre lot</Btn>}
      </div>
      {!M.length ? <p className="help" data-bt-autres-aide="">La même opération sur plusieurs lots de bouteilles : une opération est enregistrée par lot, toutes ensemble.</p> : null}
      {M.length ? <div className="tblwrap tbl-cartes"><table className="tbl" data-bt-autres-table="">
        <thead><tr><th>Lot</th><th>Bouteilles</th><th>Bouteilles concernées</th>{versPlace && aPlaces ? <th>Destination</th> : null}<th /></tr></thead>
        <tbody>{M.map((m, i) => {
          const y = lignesB.find((z) => z.a.cle === m.cle) || null; const t = m.lotId ? Rd.tir[m.lotId] : null; const rg = y ? lignesB.indexOf(y) + 1 : -1; const dep = sim && sim.ok && rg > 0 ? sim.parOp[rg] || [] : [];
          const nS = t ? btParStade(db, t).length : 0; const P = t ? btParPlace(db, t) : []; const nP = P.length > 1 || P.some((x) => x.place); const nF = t ? tirRestants(t).length : 0; const code = (Rd.lots[m.lotId] || {}).code || `lot ${i + 2}`;
          return (<tr key={m.cle} data-bt-autre={i} data-champ={`btLots.${i}`}>
            <td className="tc-titre" style={{ minWidth: 210 }}><span className="tc-l">Lot</span><SI value={m.lotId} onChange={(v) => maj(m.cle, { lotId: v, format: '', deStade: '', dePlace: '' })} placeholder="Lot de bouteilles…" options={optLots()} disabled={lecture || !!m.editId} aria-label={`Lot ${i + 2}`} data-bt-autre-lot={i} /></td>
            <td style={{ minWidth: 110 }}><span className="tc-l">Bouteilles</span><NI value={m.nb || ''} onChange={(v) => maj(m.cle, { nb: v })} placeholder={type === 'etape' ? 'toutes' : ''} disabled={lecture} aria-label={`Nombre de bouteilles, ${code}`} data-bt-autre-nb={i} /></td>
            <td style={{ minWidth: 200 }}><span className="tc-l">Bouteilles concernées</span><span className="grid gap-1">
              {t ? <BtStock db={db} t={t} court /> : null}
              {nF > 1 ? <SI plain value={m.format || ''} onChange={(v) => maj(m.cle, { format: v })} options={[{ value: '', label: type === 'etape' ? 'Tous les formats' : 'Format…' }, ...btOptionsFormat(t)]} disabled={lecture} aria-label={`Format, ${code}`} /> : null}
              {nS > 1 ? <SI plain value={m.deStade || ''} onChange={(v) => maj(m.cle, { deStade: v })} options={btOptionsStade(db, t, 'État : indifférent')} disabled={lecture} aria-label={`État des bouteilles, ${code}`} /> : null}
              {nP ? <SI plain value={m.dePlace || ''} onChange={(v) => maj(m.cle, { dePlace: v })} options={btOptionsPlace(db, t).map((o, k) => (k ? o : { ...o, label: 'Emplacement : indifférent' }))} disabled={lecture} aria-label={`Emplacement d’origine, ${code}`} /> : null}
            </span></td>
            {versPlace && aPlaces ? <td style={{ minWidth: 190 }}><span className="tc-l">Destination</span><PlaceSelect value={m.versPlace || ''} onChange={(v) => maj(m.cle, { versPlace: v })} vide="Comme le premier lot" sans disabled={lecture} placeholder="Emplacement…" aria-label={`Emplacement de destination, ${code}`} /></td> : null}
            <td className="tc-actions"><span className="flex flex-wrap items-center gap-1">
              {dep.length ? <Chip tone="bad">dépassement</Chip> : null}
              {y && y.b.error && !principalKo ? <span data-bt-autre-erreur={i}><Chip tone="warn" title={y.b.error}>à compléter</Chip></span> : null}
              {lecture ? null : <Btn size="sm" kind="ghost" onClick={() => retirer(m.cle)} aria-label={`Retirer le lot ${code}`} title="Retirer ce lot de la saisie" data-bt-autre-retirer={i}>✕</Btn>}
            </span></td>
          </tr>); })}</tbody>
      </table></div> : null}
    </div>);
}

// dégorgement : rappel des bouteilles sur pointes (seules dégorgeables quand le remuage se saisit)
function BtDegorgeNotice({ db, Rd, f }) {
  const t = f.sourceLotId ? Rd.tir[f.sourceLotId] : null; if (!t || !(t.nb > 0) || !btRegleDegorgement(db)) return null;
  const fm = tirFormatDe(t, f.format); const F = btFiltreOp({ format: fm, dePlace: f.dePlace }); const d = btDegorgeables(db, t, F); const ici = btDispo(t, F);
  if (d >= ici) return null;
  return (<div data-bt-degorge={d}><Notice tone={d > 0 ? 'info' : 'warn'}>
    <span>{d > 0 ? `${fmt(d)} bouteille(s) sur pointes peuvent être dégorgées ; les ${fmt(ici - d)} autres ne sont pas encore remuées.` : 'Aucune bouteille de ce lot n’est sur pointes : le remuage se saisit d’abord (Cave › Remuage).'}</span>
  </Notice></div>);
}
