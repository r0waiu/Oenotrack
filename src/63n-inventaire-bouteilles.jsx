// 0.165.0-alpha.1 : cartons pleins et flacons à l'unité d'une mise en carton, total calculé
function HabCompteChamps({ l, v, onChange }) {
  const x = v && typeof v === 'object' ? v : { cartons: '', unites: '' }; const lu = habCompteLire(l, v); const nom = l.code;
  return (<span className="flex flex-wrap items-center gap-1" data-hab-compte={l.habId}><span style={{ width: 80 }}><NI value={x.cartons || ''} onChange={(y) => onChange({ ...x, cartons: y })} placeholder="cartons" aria-label={`Cartons pleins comptés — ${nom}`} data-hab-compte-cartons={l.habId} /></span><span className="text-ink2">+</span><span style={{ width: 80 }}><NI value={x.unites || ''} onChange={(y) => onChange({ ...x, unites: y })} placeholder="flacons" aria-label={`Flacons à l’unité comptés — ${nom}`} data-hab-compte-unites={l.habId} /></span>{!lu.vide && !lu.erreur ? <span className="num text-sm text-ink2" data-hab-compte-total={lu.n}>{`= ${fmt(lu.n)}`}</span> : null}</span>);
}

/* ============ INVENTAIRE DES BOUTEILLES (0.104.0-alpha.1 — audit des opérations, lot 6, seconde partie ; choix validé « par lot et
   emplacement, seulement les écarts ») ============
   Cave › Bouteilles › « 📋 Inventaire » : une ligne par lot, format, état et emplacement avec le nombre attendu ; on saisit le nombre
   compté. Seuls les écarts sont enregistrés, réunis en une saisie groupée « Inventaire des bouteilles » : un même lot qui manque à un
   endroit et se retrouve à un autre devient un déplacement ; le reste, un manquant ou un excédent. Une ligne laissée vide n'est pas
   comptée. Feuille d'inventaire à imprimer pour la cave. Moteur : 16jg (btInventaireLignes, btInventaireEcarts, btInventaireEnregistrer). */
function BtInventaireSheet({ onClose }) {
  const { db, defaultDate, moi, uid } = useApp(); const act = useActFiche();
  const [date, setDate] = useState(defaultDate); const [comptes, setComptes] = useState({}); const [plus, setPlus] = useState([]); const [operateurs, setOperateurs] = useState(moi ? [moi] : []); const [notes, setNotes] = useState(''); const [caisses, setCaisses] = useState({}); // 0.148.0-alpha.1 : caisses vides comptées
  const Rd = useRd(db, date, null);
  const suiviC = caissesActif(db); const CE = useMemo(() => (suiviC ? caissesEtat(db, Rd, date) : []), [db, Rd, date, suiviC]); const nCaisses = Object.keys(caisses).filter((k) => String(caisses[k] == null ? '' : caisses[k]).trim() !== '').length;
  const L = useMemo(() => btInventaireLignes(db, Rd), [db, Rd]);
  const res = useMemo(() => btInventaireEcarts(db, Rd, L, comptes, plus), [db, Rd, L, comptes, plus]);
  const ecartDe = (cle) => res.ecarts.find((e) => e.cle === cle) || null; const erreurDe = (cle) => res.erreurs.find((e) => e.cle === cle) || null;
  const lots = btLots(Rd).sort((a, b) => frCompareNum((Rd.lots[a.lotId] || {}).code, (Rd.lots[b.lotId] || {}).code)); const aPlaces = emplacements(db).some((e) => !e.masque);
  const majP = (i, p) => setPlus((P) => P.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const valider = () => {
    const r = act((d) => btInventaireEnregistrer(d, { date, comptes, plus, operateurs, notes, caisses }, { par: uid, maintenant: new Date().toISOString() }),
      res.n ? `Inventaire des flacons : ${res.comptees} ligne(s) comptée(s), ${res.n} écart(s) enregistré(s).` : nCaisses ? `Inventaire des flacons : ${res.comptees} ligne(s) comptée(s), caisses vides comptées.` : `Inventaire des flacons : ${res.comptees} ligne(s) comptée(s), aucun écart — rien à enregistrer.`);
    if (r && r.ok) onClose();
    return r;
  };
  const sections = () => [{ head: ['Emplacement', 'Lot de tirage', 'Format', 'État', 'Rangement', 'Attendu', 'Compté', 'Observations'],
    rows: L.map((l) => [l.hab ? (l.carton ? 'En carton' : 'Habillés') : l.fini ? 'Lot fini (non habillés)' : l.chemin || 'Sans emplacement', l.code, btFormatNom(l.format), stadeLabel(db, l.stade), l.hab && l.par ? `${fmt(l.cartons)} carton(s) de ${fmt(l.par)}${l.unites ? ` + ${fmt(l.unites)}` : ''}` : l.rang || '', fmt(l.attendu), '', '']), vide: 'Aucun flacon en cave à cette date.' },
    ...(suiviC && CE.length ? [{ titre: 'Caisses vides', head: ['Référence', 'Possédées', 'Occupées', 'Vides attendues', 'Vides comptées'], rows: CE.map((x) => [x.ref.nom, fmt(x.possedees), fmt(x.occupees), fmt(x.libres), '']) }] : [])];
  return (
    <FormSheet wide title="Inventaire des flacons" sub={`${L.length} ligne(s) · ${fmt(sum(L, (l) => l.attendu))} flacons attendus`} onClose={onClose} onSave={valider} saveLabel={`✓ Enregistrer les écarts (${res.n + nCaisses})`}
      extraFooter={<span className="mr-auto"><ImprimerListe nom="inventaire-bouteilles" titre="Feuille d’inventaire des flacons" sub={`Cave · ${fmtDate(date)}`} sections={sections} label="🖨 Feuille d’inventaire" /></span>}>
      <div data-bt-inventaire={L.length} className="grid gap-3">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))' }}>
          <Field label="Date de l’inventaire" champ="date"><DI value={date} onChange={setDate} /></Field>
          <div><OperateursPicker value={operateurs} onChange={setOperateurs} /></div>
        </div>
        <Aide id="inventaire-bouteilles" resume="Saisissez le nombre compté des tas vérifiés ; laissez vides ceux qui ne l’ont pas été." titre="Comment ça marche">Chaque tas de flacons (un lot, un format, un état, un emplacement) est listé avec le nombre attendu d’après les opérations saisies. Les lots habillés et les cartons en stock se comptent en cartons pleins et en flacons à l’unité. Seuls les écarts sont enregistrés. Des flacons d’un lot qui manquent à un emplacement et se retrouvent à un autre deviennent un déplacement ; le reste est enregistré en manquant ou en excédent, et compte dans la DRM. Les écarts sont réunis dans le journal sous « Inventaire des flacons ».</Aide>
        {L.length ? <div className="tblwrap tbl-cartes" data-champ="comptes"><table className="tbl" data-bt-inventaire-table="">
          <thead><tr><th>Emplacement</th><th>Lot de tirage</th><th>Format et état</th><th className="r">Attendu</th><th>Compté</th><th className="r">Écart</th></tr></thead>
          <tbody>{L.map((l) => { const e = ecartDe(l.cle); const er = erreurDe(l.cle); const v = comptes[l.cle]; const lu = habCompteLire(l, v); const compte = !lu.vide && !lu.erreur; const G = l.hab ? L.filter((x) => x.groupe === l.groupe) : [];
            return (<tr key={l.cle} data-bt-inventaire-ligne={l.cle} data-champ={`comptes.${l.cle}`}>
              <td className="tc-titre" translate="no">{l.hab ? <span translate="yes" data-bt-inventaire-hab={l.carton ? 'carton' : 'habille'}>{l.carton ? 'En carton' : 'Habillés'}{G.length > 1 ? <span className="block text-xs text-ink2" data-bt-inventaire-groupe={l.groupe}><span>Lot habillé</span> <span translate="no">{l.groupeCode}</span>{` : ${fmt(sum(G, (x) => x.attendu))} flacons attendus`}</span> : null}</span> : l.fini ? <span className="text-ink2" translate="yes" data-bt-inventaire-fini="">Lot fini (non habillés)</span> : l.chemin ? <b>{l.chemin}</b> : <span className="text-ink2" translate="yes">Sans emplacement</span>}</td>
              <td translate="no"><span className="tc-l" translate="yes">Lot de tirage</span><b>{l.code}</b></td>
              <td><span className="tc-l">Format et état</span><span className="text-sm">{[l.format ? btFormatNom(l.format) : '', l.stade ? stadeLabel(db, l.stade) : ''].filter(Boolean).join(' · ')}</span>{l.hab && l.par ? <span className="block text-xs text-ink2">{`${fmt(l.cartons)} carton(s) de ${fmt(l.par)}`}{l.unites ? <span>{` + ${fmt(l.unites)} flacon(s)`}</span> : null}</span> : null}{l.cond ? <span className="block text-xs text-ink2" data-bt-inventaire-rang={l.cond}>{l.cond === 'pupitre' ? <span>Sur pupitre</span> : <><span className="num">{fmt(l.caisses)}</span>{' × '}<span translate="no">{(caisseRefDe(db, l.ref) || {}).nom || caisseTypeNom(l.caisse)}</span></>}</span> : null}</td>
              <td className="r num"><span className="tc-l">Attendu</span>{fmt(l.attendu)}</td>
              <td style={{ minWidth: 110 }}><span className="tc-l">Compté</span>{l.hab && l.par ? <HabCompteChamps l={l} v={v} onChange={(x) => setComptes((m) => ({ ...m, [l.cle]: x }))} /> : <NI value={v === undefined ? '' : String(v)} onChange={(x) => setComptes((m) => ({ ...m, [l.cle]: x }))} aria-label={`Flacons comptés — ${l.code}${l.chemin ? ` — ${l.chemin}` : ''}`} data-bt-inventaire-compte={l.cle} />}</td>
              <td className="r num" data-bt-inventaire-ecart={l.cle}><span className="tc-l">Écart</span>{er ? <Chip tone="bad" title={er.msg}>à corriger</Chip> : e ? <Chip tone={e.ecart < 0 ? 'warn' : 'info'}>{`${e.ecart > 0 ? '+' : '−'} ${fmt(Math.abs(e.ecart))}`}</Chip> : compte ? <Chip tone="ok">conforme</Chip> : '—'}</td>
            </tr>); })}</tbody>
        </table></div> : <Empty>Aucun flacon en cave à cette date.</Empty>}
        <div className="grid gap-2" data-bt-inventaire-plus={plus.length} data-champ="plus">
          <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Flacons trouvés ailleurs</span><Btn size="sm" onClick={() => setPlus((P) => [...P, { lotId: '', nb: '', place: '', stade: '', format: '' }])} disabled={!lots.length} title="Des flacons d’un lot trouvés à un emplacement où l’on n’en attendait pas" data-bt-inventaire-plus-ajouter="">＋ Ligne</Btn></div>
          {plus.map((p, i) => { const t = p.lotId ? Rd.tir[p.lotId] : null; const er = res.erreurs.find((e) => e.cle.startsWith(`plus.${i}.`));
            return (<div key={i} className="flex flex-wrap items-end gap-2" data-bt-inventaire-plus-ligne={i}>
              <span data-champ={`plus.${i}.lotId`} style={{ minWidth: 200 }}><SI plain value={p.lotId} onChange={(v) => majP(i, { lotId: v, stade: '', format: '' })} options={[{ value: '', label: 'Lot de tirage…' }, ...lots.map((x) => ({ value: x.lotId, label: `${(Rd.lots[x.lotId] || {}).code || ''} · ${fmt(x.nb)} flacons`, donnee: true }))]} aria-label={`Lot des flacons trouvés ${i + 1}`} /></span>
              {t && btParStade(db, t).length > 1 ? <span style={{ minWidth: 150 }}><SI plain value={p.stade} onChange={(v) => majP(i, { stade: v })} options={[{ value: '', label: 'État…' }, ...btParStade(db, t).map((x) => ({ value: x.stade, label: stadeLabel(db, x.stade) }))]} aria-label={`État des flacons trouvés ${i + 1}`} /></span> : null}
              {t && btParRangement(db, t).length > 1 ? <span style={{ minWidth: 170 }} data-champ={`plus.${i}.rang`}><SI plain value={p.rang || ''} onChange={(v) => majP(i, { rang: v })} options={btParRangement(db, t).map((g) => ({ value: g.cond ? g.cle : '', label: g.cond ? btDeRangLibelle(db, btDeRangDeGroupe(g)) : btRangementNom('vrac') }))} aria-label={`Rangement des flacons trouvés ${i + 1}`} data-bt-inventaire-plus-rang={i} /></span> : null}
              {t && tirRestants(t).length > 1 ? <span style={{ minWidth: 150 }}><SI plain value={p.format} onChange={(v) => majP(i, { format: v })} options={[{ value: '', label: 'Format…' }, ...tirRestants(t).map((x) => ({ value: x.format, label: btFormatNom(x.format) }))]} aria-label={`Format des flacons trouvés ${i + 1}`} /></span> : null}
              {aPlaces ? <span data-champ={`plus.${i}.place`} style={{ minWidth: 200 }}><PlaceSelect value={p.place || ''} onChange={(v) => majP(i, { place: v })} vide="Sans emplacement" placeholder="Emplacement…" aria-label={`Emplacement des flacons trouvés ${i + 1}`} /></span> : null}
              <span data-champ={`plus.${i}.nb`} style={{ width: 120 }}><NI entier value={p.nb} onChange={(v) => majP(i, { nb: v })} placeholder="bouteilles" aria-label={`Flacons trouvés ${i + 1}`} data-bt-inventaire-plus-nb={i} /></span>
              <Btn size="sm" kind="ghost" onClick={() => setPlus((P) => P.filter((y, k) => k !== i))} aria-label={`Retirer la ligne ${i + 1}`}>✕</Btn>
              {er ? <span className="champ-erreur basis-full">{er.msg}</span> : null}
            </div>); })}
        </div>
        {suiviC && CE.length ? <div className="grid gap-2" data-bt-inventaire-caisses={CE.length} data-champ="caisses"><span className="lbl" style={{ margin: 0 }}>Caisses vides</span>
          <p className="help">Facultatif : comptez les caisses vides de chaque référence ; l’écart avec le stock des caisses est enregistré comme un inventaire des caisses, après les flacons.</p>
          <div className="tblwrap tbl-cartes"><table className="tbl"><thead><tr><th>Référence</th><th className="r">Vides attendues</th><th>Vides comptées</th></tr></thead><tbody>
            {CE.map((x) => <tr key={x.ref.id} data-bt-inventaire-caisse={x.ref.id} data-champ={`caisses.${x.ref.id}`}><td className="tc-titre" translate="no"><b>{x.ref.nom}</b></td><td className="r num"><span className="tc-l">Vides attendues</span>{fmt(x.libres)}</td><td style={{ minWidth: 110 }}><span className="tc-l">Vides comptées</span><NI entier value={caisses[x.ref.id] || ''} onChange={(v) => setCaisses((m) => ({ ...m, [x.ref.id]: v }))} aria-label={`Caisses vides comptées — ${x.ref.nom}`} data-bt-inventaire-caisse-compte={x.ref.id} /></td></tr>)}
          </tbody></table></div></div> : null}
        <p className="text-sm" data-bt-inventaire-bilan="">{`${res.comptees} ligne(s) comptée(s) sur ${L.length + plus.length} · ${res.n} écart(s) à enregistrer`}{res.n ? <span>{` · ${fmt(res.bilan.deplace)} déplacée(s), ${fmt(res.bilan.manquant)} manquante(s), ${fmt(res.bilan.surplus)} en plus`}</span> : null}</p>
        <Field label="Notes"><TI value={notes} onChange={setNotes} placeholder="Observations (facultatif)" /></Field>
      </div>
    </FormSheet>
  );
}
