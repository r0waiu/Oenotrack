/* ============ ANALYSES › ÉCHANTILLONS CODÉS ET RÉGLAGES DES LABORATOIRES (0.108.0-alpha.1) ============
   Prélever (un ou plusieurs échantillons : cuve, ou préparation — liqueur, levain), n° EC26-0001 proposé, étiquettes à QR (le QR ne
   contient que le code), feuille d'envoi au laboratoire, statuts (prélevé → envoyé → résultats reçus, posé par l'import du fichier).
   Réglages : correspondances des libellés du laboratoire (paramètre choisi ou ignoré) et formats de colonnes retenus. */
function EchantillonForm({ id, preset, onClose }) {
  const { db, defaultDate, uid } = useApp(); const act = useActFiche(); const e = id ? echDe(db, id) : null;
  const p0 = preset || {};
  const [f, set, setF] = useDraft({ date: e ? e.date : p0.date || defaultDate, heure: e ? e.heure || '' : '', code: e ? e.code : '', labo: e ? e.labo || '' : (echantillons(db).slice(-1)[0] || {}).labo || '', demandes: e ? e.demandes || '' : '', notes: e ? e.notes || '' : '',
    lignes: e ? [{ k: 0, v: echCibleVal(e) }] : (p0.lignes && p0.lignes.length ? p0.lignes : [{}]).map((x, i) => ({ k: i, v: echCibleVal(x) })) });
  const Rd = useMemo(() => getR(db, isoOK(f.date) ? f.date : undefined), [db, f.date]);
  const opts = useMemo(() => { const o = echCiblesOptions(db, Rd); f.lignes.forEach((l) => { if (l.v && !o.some((x) => x.value === l.v)) o.push({ value: l.v, label: echCibleTexte(db, getR(db), echCibleDe(l.v)) }); }); return o; }, [db, Rd, f.lignes]);
  const codes = useMemo(() => { const r = []; return f.lignes.map(() => { const c = echCodeSuivant(db, f.date, r); r.push(c); return c; }); }, [db, f.date, f.lignes.length]);
  const majL = (i, v) => setF((x) => ({ ...x, lignes: x.lignes.map((l, j) => (j === i ? { ...l, v } : l)) }));
  const save = () => {
    const C = { date: f.date, heure: f.heure, demandes: f.demandes, labo: f.labo, notes: f.notes };
    const r = e ? act((d) => echantillonSave(d, { ...C, code: f.code, ...echCibleDe(f.lignes[0].v) }, id, uid), 'Échantillon modifié.')
      : act((d) => echantillonsCreer(d, f.lignes.map((l) => echCibleDe(l.v)), C, uid), f.lignes.length > 1 ? `Échantillons prélevés : ${f.lignes.length}.` : 'Échantillon prélevé.');
    if (r && r.ok) onClose(r);
  };
  return (
    <FormSheet title={e ? `Échantillon ${e.code}` : 'Prélever des échantillons'} sub="Un code par échantillon : écrit sur l’étiquette et repris par le laboratoire" onClose={onClose} onSave={save} saveLabel={e ? 'Enregistrer' : `✓ Prélever (${f.lignes.length})`} wide>
      <div data-ech-form="">
        <G n={3}><Field label="Date du prélèvement" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field><Field label="Heure (facultative)" champ="heure"><TI value={f.heure} onChange={(v) => set('heure', v)} placeholder="hh:mm" data-ech-heure="" /></Field>
          <Field label="Laboratoire"><TI value={f.labo} onChange={(v) => set('labo', v)} placeholder="Nom du laboratoire" data-ech-labo="" /></Field></G>
        <Field label="Analyses demandées" help="Reprises sur l’étiquette et la feuille d’envoi."><TI value={f.demandes} onChange={(v) => set('demandes', v)} placeholder="ex. SO₂ libre et total, AV, pH" data-ech-demandes="" /></Field>
        <Group label={e ? 'Prélevé dans' : 'Prélevés dans'} champ="lignes">
          <div className="space-y-2" data-ech-lignes={f.lignes.length}>
            {f.lignes.map((l, i) => (
              <div key={l.k} className="flex flex-wrap items-end gap-2" data-ech-ligne={i}>
                <Field label={`Cuve ou préparation ${i + 1}`} champ={e ? 'lotId' : `lignes.${i}.cible`} className="min-w-0 flex-1"><SI value={l.v} onChange={(v) => majL(i, v)} placeholder="Choisir…" options={opts} aria-label={`Cuve ou préparation ${i + 1}`} /></Field>
                {e ? <Field label="Code" champ="code"><TI value={f.code} onChange={(v) => set('code', v)} style={{ width: 130 }} data-ech-code="" /></Field> : <span className="chip mb-2" translate="no" data-ech-code-propose={i}>{codes[i]}</span>}
                {!e && f.lignes.length > 1 ? <Btn size="sm" kind="ghost" className="mb-1" onClick={() => setF((x) => ({ ...x, lignes: x.lignes.filter((_, j) => j !== i) }))} aria-label={`Retirer la ligne ${i + 1}`}>✕</Btn> : null}
              </div>))}
            {!e ? <Btn size="sm" onClick={() => setF((x) => ({ ...x, lignes: [...x.lignes, { k: Date.now(), v: '' }] }))} data-ech-ajouter="">＋ Autre cuve ou préparation</Btn> : null}
          </div>
        </Group>
        <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
      </div>
    </FormSheet>
  );
}

// étiquettes : planche A4 de 24 (70 × 37 mm) — QR = le code seul
function EchEtiquettesSheet({ ids, onClose }) {
  const { db, R } = useApp(); const L = ids.map((id) => echDe(db, id)).filter(Boolean); const ref = useRef(null);
  const out = useReportOutput(ref, `etiquettes-echantillons-${todayISO()}`, { format: 'etiq-a4', units: (root) => Array.from(root.querySelectorAll('.etq-page')).map((el) => ({ el, orientation: 'portrait', fit: 'page', format: 'A4', marge: 0, svgScale: 4 })) });
  const pages = []; for (let i = 0; i < L.length; i += 24) pages.push(L.slice(i, i + 24));
  return (
    <Sheet wide title="Étiquettes des échantillons" sub={`${L.length} échantillon(s) · planche A4 de 24 étiquettes 70 × 37 mm`} onClose={onClose} footer={<BoutonsSortie out={out} html={false} />}>
      <p className="help no-print mb-3">Le QR code ne contient que le code de l’échantillon : demandez au laboratoire de le reprendre dans la référence du client.</p>
      <div className="etq-scroll"><div ref={ref} className="report etiquettes" data-format="a4" data-ech-etiquettes={L.length}>
        {pages.map((pg, i) => <div key={i} className="etq-page etq-page-a4">{pg.map((e) => (
          <div key={e.id} className="etq etq-a4" data-ech-etiquette={e.code}><QrImage texte={e.code} titre={`QR ${e.code}`} className="etq-qr" />
            <div className="etq-txt"><div className="etq-nom" translate="no">{e.code}</div><div className="etq-sub" translate="no">{echCibleTexte(db, R, e)}</div>
              <div className="etq-sub"><span className="num">{fmtDate(e.date)}</span>{e.heure ? <span className="num">{` ${e.heure}`}</span> : null}</div>{e.demandes ? <div className="etq-pied" translate="no">{e.demandes}</div> : null}</div></div>))}</div>)}
      </div></div>
    </Sheet>
  );
}

const ECH_FILTRES = [['attente', 'En attente'], ['recu', 'Résultats reçus'], ['annule', 'Annulés'], ['tous', 'Tous']];
function EchantillonsVue() {
  const { db, R, act, confirm, camp, uid, openEchFiche } = useApp(); const lecture = useLectureSeule('analyses') || camp.figee; const [scan, setScan] = useState(false); // 0.174.0-alpha.1
  const [filtre, setFiltre] = useState('attente'); const [sel, setSel] = useState([]); const [form, setForm] = useState(null); const [etiq, setEtiq] = useState(null); const [q, setQ] = useState(''); const [envoiS, setEnvoiS] = useState(null); // 0.178.0-alpha.1 : recherche, envoi avec son n° de commande
  const tous = useMemo(() => echantillons(db).map((e) => ({ ...e, st: echStatut(db, e) })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : frCompareNum(b.code, a.code))), [db]);
  const trouves = useMemo(() => (norm(q).trim().length >= 2 ? new Set(echChercher(db, R, q).map((e) => e.id)) : null), [db, R, q]);
  const rows = tous.filter((e) => (trouves ? trouves.has(e.id) : filtre === 'tous' ? true : filtre === 'attente' ? ['preleve', 'envoye'].includes(e.st) : e.st === filtre));
  const nAtt = tous.filter((e) => ['preleve', 'envoye'].includes(e.st)).length;
  const choix = sel.filter((id) => rows.some((e) => e.id === id));
  const basculer = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const statut = (ids, st, msg) => { const r = act((d) => echantillonsStatut(d, ids, st, uid), msg); if (r && r.ok) setSel([]); };
  const suppr = async (e) => { const ok = await confirm({ title: `Supprimer l’échantillon ${e.code} ?`, body: 'Son code ne sera plus reconnu à l’import du fichier du laboratoire.', ok: 'Supprimer', danger: true }); if (ok) act((d) => echantillonDelete(d, e.id), 'Échantillon supprimé.'); };
  const envoi = () => { const ids = choix.length ? choix : rows.map((e) => e.id); return [{ head: echEnvoiEntetes(db, ids), rows: echEnvoiTable(db, R, ids) }]; };
  const cmdes = uniq((choix.length ? rows.filter((e) => choix.includes(e.id)) : rows).map((e) => e.commande || '').filter(Boolean));
  return (
    <div data-echantillons={tous.length}>
      <Aide id="echantillons" resume="Un code par échantillon, repris par le laboratoire : les résultats retrouvent seuls leur cuve.">
        <p>Prélevez, imprimez l’étiquette et la feuille d’envoi, puis demandez au laboratoire de reprendre le code (EC26-0001…) dans la référence du client. À l’import du fichier du laboratoire, chaque résultat est rattaché à sa cuve, à son lot ou à sa préparation et à la date du prélèvement.</p>
      </Aide>
      <Sec title={`Échantillons (${rows.length})`} right={<><Btn onClick={() => setScan(true)} title="Lire l’étiquette QR d’un échantillon" data-ech-scanner="">📷 Scanner</Btn>{!lecture ? <Btn kind="primary" onClick={() => setForm({})} data-ech-nouveau="">＋ Prélever des échantillons</Btn> : null}</>}>
        <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Échantillons affichés">
          {ECH_FILTRES.map(([k, l]) => <Btn key={k} size="sm" kind={filtre === k ? 'primary' : undefined} aria-pressed={filtre === k} onClick={() => { setFiltre(k); setSel([]); }} data-ech-filtre={k}>{k === 'attente' ? `${l} (${nAtt})` : l}</Btn>)}
          <span className="ml-auto flex flex-wrap gap-2">
            {!lecture ? <Btn size="sm" disabled={!choix.length} onClick={() => setEnvoiS(choix)} data-ech-envoyer="">{`📤 Marquer envoyés (${choix.length})`}</Btn> : null}
            <Btn size="sm" disabled={!choix.length} onClick={() => setEtiq(choix)} data-ech-etiquettes-ouvrir="">{`🖨 Étiquettes (${choix.length})`}</Btn>
            <ImprimerListe nom="envoi-echantillons" titre="Feuille d’envoi au laboratoire" sub={`${choix.length || rows.length} échantillon(s)${cmdes.length === 1 ? ` · commande n° ${cmdes[0]}` : ''}`} sections={envoi} orientation="portrait" label="🖨 Feuille d’envoi" />
          </span>
        </div>
        {tous.length ? <div className="mb-3" style={{ maxWidth: 420 }}><TI value={q} onChange={setQ} placeholder="Code, n° de commande, cuve, lot…" aria-label="Rechercher un échantillon" data-ech-recherche="" /></div> : null}
        <TblCartes rows={rows} id="echantillons" dates={(e) => e.date} empty={tous.length ? 'Aucun échantillon pour ce filtre.' : <VideAction data="echantillons" titre="Aucun échantillon prélevé" texte="Prélevez un échantillon : son code, repris par le laboratoire, rattache seul les résultats importés à la bonne cuve." action={lecture ? null : '＋ Prélever des échantillons'} onAction={() => setForm({})} />} data-ech-liste="" cols={[
          { h: '', r: (e) => <input type="checkbox" checked={sel.includes(e.id)} onChange={() => basculer(e.id)} aria-label={`Choisir ${e.code}`} data-ech-choisir={e.code} /> },
          { h: 'Code', r: (e) => <button type="button" className="linkish" onClick={() => openEchFiche(e.id)} aria-label={`Fiche de l’échantillon ${e.code}`}><b translate="no" data-ech-ligne-code={e.code}>{e.code}</b></button> },
          { h: 'Prélevé le', r: (e) => <span className="num">{fmtDate(e.date)}{e.heure ? ` ${e.heure}` : ''}</span> },
          { h: 'Cuve, lot ou préparation', r: (e) => <span translate="no">{echCibleTexte(db, R, e)}</span> },
          { h: 'Analyses demandées', r: (e) => <span translate="no">{e.demandes || '—'}</span> },
          { h: 'Statut', r: (e) => { const s = echStatutDef(e.st); return <span className="inline-flex flex-wrap items-center gap-1"><Chip tone={s[2] === 'neutre' ? undefined : s[2]} data-ech-statut={e.st}>{s[1]}</Chip>{e.commande ? <Chip title="N° de commande du laboratoire"><span translate="no" data-ech-commande={e.commande}>{`cde ${e.commande}`}</span></Chip> : null}{e.numeroLabo ? <Chip title="N° de l’échantillon au laboratoire"><span translate="no">{`n° ${e.numeroLabo}`}</span></Chip> : null}{e.st === 'recu' ? <span className="text-xs text-ink2">{`${echAnalyses(db, e.id).length} analyse(s)`}</span> : null}</span>; } },
          { h: '', r: (e) => (lecture ? null : <LigneActions titre={e.code} onModifier={e.st === 'recu' ? undefined : () => setForm({ id: e.id })} onSupprimer={() => suppr(e)}>
            {(fermer) => <>{e.st !== 'annule' && e.st !== 'recu' ? <MenuItem ic="✕" onClick={() => { fermer(); statut([e.id], 'annule', 'Échantillon annulé.'); }} data-ech-annuler={e.code}>Annuler l’échantillon</MenuItem> : null}
              {e.st === 'envoye' ? <MenuItem ic="✎" onClick={() => { fermer(); setEnvoiS([e.id]); }} data-ech-envoi-modifier={e.code}>Modifier l’envoi</MenuItem> : null}
              {e.st === 'annule' || e.st === 'envoye' ? <MenuItem ic="↺" onClick={() => { fermer(); statut([e.id], 'preleve', 'Échantillon remis à « prélevé ».'); }} data-ech-reprendre={e.code}>Remettre à « prélevé »</MenuItem> : null}</>}
          </LigneActions>) }]} />
      </Sec>
      {form ? <EchantillonForm id={form.id} onClose={(r) => { setForm(null); if (r && r.ids && r.ids.length) setSel(r.ids); }} /> : null}
      {envoiS ? <EchEnvoiSheet ids={envoiS} onClose={() => setEnvoiS(null)} /> : null}
      {etiq ? <EchEtiquettesSheet ids={etiq} onClose={() => setEtiq(null)} /> : null}
      {scan ? <ScannerSheet pour="ech" onClose={() => setScan(false)} onSuite={(ids) => { setScan(false); setFiltre('tous'); setSel(ids); }} /> : null}
    </div>
  );
}

// Analyses › Réglages : correspondances et formats retenus des laboratoires
function LabosReglages() {
  const { db, act, uid } = useApp(); const l1 = useLectureSeule('analyses'); const l2 = useLectureSeule('params'); const lecture = l1 && l2;
  const C = labosCorrespondances(db); const F = labosFormats(db); const par = (id) => (db.analysesParams || []).find((p) => p.id === id);
  return (
    <Sec title="Fichiers des laboratoires" data-labos-reglages="">
      <p className="help mb-2">Libellés du laboratoire rattachés à vos paramètres, et colonnes indiquées pour un fichier qu’Œnotrack ne lisait pas seul : repris à chaque import, pour toute l’équipe.</p>
      <div className="mb-3"><b className="text-sm">Correspondances des libellés</b>
        {Object.keys(C).length ? <div data-labos-correspondances=""><Tbl rows={Object.keys(C).sort()} cols={[
          { h: 'Libellé du laboratoire', r: (k) => <span translate="no">{k}</span> },
          { h: 'Paramètre', r: (k) => (C[k] === ECH_IGNORER ? <Chip>Ignoré</Chip> : <span translate="no">{(par(C[k]) || {}).nom || '?'}</span>) },
          { h: '', r: (k) => (lecture ? null : <Btn size="sm" kind="ghost" onClick={() => act((d) => labosCorrespondancesSet(d, { [k]: '' }, uid), 'Correspondance retirée.')} data-labo-corr-retirer={k}>Retirer</Btn>) }]} /></div>
          : <p className="text-sm text-ink2">Aucune : elles se notent à l’import, quand un libellé n’est pas reconnu.</p>}</div>
      <div><b className="text-sm">Formats de colonnes retenus</b>
        {F.length ? <div data-labos-formats=""><Tbl rows={F} cols={[
          { h: 'Laboratoire', r: (f) => <b translate="no">{f.nom}</b> }, { h: 'Forme', r: (f) => (f.forme === 'long' ? 'Une ligne par résultat' : 'Une colonne par paramètre') },
          { h: '', r: (f) => (lecture ? null : <Btn size="sm" kind="ghost" onClick={() => act((d) => labosFormatDelete(d, f.id, uid), 'Format retiré.')} data-labo-format-retirer={f.nom}>Retirer</Btn>) }]} /></div>
          : <p className="text-sm text-ink2">Aucun : « Indiquer les colonnes… » à l’import d’un tableur en ajoute un.</p>}</div>
    </Sec>
  );
}

// import générique : colonnes d'un tableur indiquées une fois, retenues pour ce laboratoire
function LaboColonnesSheet({ lignes, fichier, onApplique, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche();
  const [f, set] = useDraft({ nom: '', forme: 'long', ligne: 0, colonnes: { echantillon: '', refs: [], parametre: '', resultat: '', unite: '', date: '', dossier: '' } });
  const H = (lignes[f.ligne] || { cells: [] }).cells; const opts = H.map((c) => ({ value: String(c.x), label: `${String.fromCharCode(65 + (c.x % 26))} · ${c.s}`.slice(0, 60) }));
  const col = (k, v) => set('colonnes', { ...f.colonnes, [k]: v });
  const apercu = useMemo(() => { if (laboFormatControle({ ...f, nom: f.nom || 'x' })) return null; try { return laboFormatLire(db, lignes, f); } catch (e) { return null; } }, [db, lignes, f]);
  const save = () => { const r = act((d) => labosFormatSave(d, f, uid, null, lignes), 'Format du laboratoire retenu.'); if (r && r.ok) { const d2 = clone(db); labosFormatSave(d2, f, uid, null, lignes); onApplique(d2); } }; // relu aussitôt avec le format retenu
  return (
    <FormSheet title="Indiquer les colonnes du fichier" sub={fichier} onClose={onClose} onSave={save} saveLabel="✓ Retenir et relire" wide>
      <div className="space-y-3" data-labo-colonnes="">
        <G n={3}><Field label="Laboratoire (nom du format)" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} data-labo-nom="" /></Field>
          <Field label="Ligne des titres" champ="ligne"><SI value={String(f.ligne)} onChange={(v) => set('ligne', parseInt(v, 10) || 0)} options={lignes.slice(0, 15).map((l, i) => ({ value: String(i), label: `${i + 1} · ${l.texte}`.slice(0, 70) }))} data-labo-ligne="" /></Field>
          <Field label="Forme du fichier" champ="forme"><SI value={f.forme} onChange={(v) => set('forme', v)} options={[{ value: 'long', label: 'Une ligne par résultat' }, { value: 'large', label: 'Une colonne par paramètre' }]} data-labo-forme="" /></Field></G>
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))' }}>
          {LABO_ROLES.filter(([k]) => f.forme === 'long' || !['parametre', 'resultat', 'unite'].includes(k)).map(([k, l]) => (k === 'refs'
            ? <Field key={k} label={l} champ={`col:${k}`}><span data-labo-col={k}><SI value={String(f.colonnes.refs[0] ?? '')} onChange={(v) => col('refs', v === '' ? [] : [Number(v)])} placeholder="—" options={opts} aria-label={l} /></span></Field>
            : <Field key={k} label={l} champ={`col:${k}`}><span data-labo-col={k}><SI value={String(f.colonnes[k] ?? '')} onChange={(v) => col(k, v)} placeholder="—" options={opts} aria-label={l} /></span></Field>))}
        </div>
        {apercu ? <div data-labo-apercu={apercu.echantillons.length}><Notice tone="ok">{`${apercu.echantillons.length} échantillon(s), ${sum(apercu.echantillons, (e) => e.vals.length)} résultat(s) reconnu(s)${apercu.inconnus.length ? `, ${apercu.inconnus.length} libellé(s) à rattacher` : ''}.`}</Notice></div>
          : <p className="help">Choisissez au moins la colonne du n° ou de la référence{f.forme === 'long' ? ', des paramètres et des résultats' : ''}.</p>}
      </div>
    </FormSheet>
  );
}
