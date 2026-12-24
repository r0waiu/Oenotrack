/* ============ CONTENANTS (0.72.0-alpha.1) : bloc « Fût », choix de la zone, création en lot, filtre par zone ============
   Moteur : 31b-contenants-zones.js. Choix validés : bloc « Fût » dédié (nombre de vins calculé d'après le millésime du premier vin),
   création en lot de tout type (préfixe + n° ou liste de noms), filtre par zone sur le plan, les cartes, la liste et les indicateurs,
   retenu sur cet appareil (`oenotrack-cuverie-zones` = { [siteId]: [zones…, '_hors'] }). */

// résumé d'un fût, morceau par morceau (traduits séparément ; la forêt ou l'origine est une donnée)
function FutResume({ c }) {
  const f = (c && c.fut) || {}; const n = futNbVins(c);
  const P = [f.essence ? <span key="e">{futLib(FUT_ESSENCES, f.essence)}</span> : null, f.origine ? <span key="o" translate="no">{f.origine}</span> : null,
    f.chauffe ? <span key="c">{futLib(FUT_CHAUFFES, f.chauffe)}</span> : null, f.grain ? <span key="g">{futLib(FUT_GRAINS, f.grain)}</span> : null,
    n != null ? <span key="n" data-fut-vins={n}>{futVinsTexte(n)}</span> : null].filter(Boolean);
  return <span className="inline-flex flex-wrap gap-x-1">{P.map((x, i) => <Fragment key={i}>{i ? <span aria-hidden="true">·</span> : null}{x}</Fragment>)}</span>;
}
const futDraft = (c) => { const f = (c && c.fut) || {}; return { essence: f.essence || '', origine: f.origine || '', chauffe: f.chauffe || '', grain: f.grain || '', premierVin: f.premierVin ? String(f.premierVin) : '' }; };
// bloc « Fût » des formulaires (contenants en bois) ; v = brouillon futDraft, onChange(patch)
function FutChamps({ v, onChange }) {
  const opt = (L) => [{ value: '', label: '—' }, ...L.map(([k, l]) => ({ value: k, label: l }))];
  const a = parseInt(v.premierVin, 10); const n = a >= 1900 && a <= 2100 ? Math.max(0, futAnneeRef() - a) : null;
  return (
    <Group label="🪵 Fût (bois)" help="Le tonnelier est le fabricant. Le nombre de vins se calcule d’après le millésime du premier vin logé : changez ce millésime pour le corriger.">
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,170px),1fr))' }} data-fut-champs="">
        <Field label="Essence du bois"><SI plain value={v.essence} onChange={(x) => onChange({ essence: x })} options={opt(FUT_ESSENCES)} aria-label="Essence du bois" data-fut-essence="" /></Field>
        <Field label="Forêt, origine"><TI value={v.origine} onChange={(x) => onChange({ origine: x })} placeholder="ex. Allier, Tronçais, Vosges" aria-label="Forêt ou origine du bois" maxLength={FUT_ORIGINE_MAX} /></Field>
        <Field label="Chauffe"><SI plain value={v.chauffe} onChange={(x) => onChange({ chauffe: x })} options={opt(FUT_CHAUFFES)} aria-label="Chauffe" data-fut-chauffe="" /></Field>
        <Field label="Grain"><SI plain value={v.grain} onChange={(x) => onChange({ grain: x })} options={opt(FUT_GRAINS)} aria-label="Grain" /></Field>
        <Field label="Millésime du premier vin" champ="premierVin" help={n != null ? `Nombre de vins : ${futVinsTexte(n)} (millésime ${futAnneeRef()})` : 'vide : nombre de vins inconnu'}><TI value={v.premierVin} onChange={(x) => onChange({ premierVin: x })} inputMode="numeric" placeholder="ex. 2024" aria-label="Millésime du premier vin" data-fut-premier="" /></Field>
      </div>
    </Group>
  );
}
// choix de la zone d'un contenant : '' = selon sa place sur le plan (zone déduite, comme avant), « hors zone », ou une zone du site
function ZoneChoix({ siteId, value, onChange, actuelle }) {
  const { db } = useApp(); const st = siteDe(db, siteId); const Z = ((st && st.zones) || []).filter(Boolean);
  if (!Z.length) return null;
  const za = actuelle ? Z.find((z) => z.id === actuelle) : null;
  return <Field label="Zone du plan" champ="zoneId" help={!value && za ? `actuellement : ${za.label || '—'} (d’après sa place sur le plan)` : ''}><SI plain value={value || ''} onChange={onChange} options={[{ value: '', label: 'Selon sa place sur le plan' }, { value: ZONE_AUCUNE, label: 'Hors zone' }, ...Z.map((z) => ({ value: z.id, label: z.label || '—' }))]} aria-label="Zone du plan" data-cont-zone-choix="" /></Field>;
}

/* ---------- 0.72.0-alpha.2 : ranger un ou plusieurs contenants dans une zone (menu « ⋯ », fiche, sélection multiple) ----------
   Choix validés : accès depuis le menu « ⋯ » et la fiche du contenant, plusieurs à la fois depuis la sélection multiple, « ＋ Zone »
   visible à côté du filtre des zones sans déverrouiller le plan. Une zone peut être créée sur place. */
// 0.127.0-alpha.1 — contenants masqués du plan : liste, fiche d'un contenant, « Remettre sur le plan » (un par un ou tous)
// 0.181.0-alpha.1 : contenants masqués du plan sur cet appareil seulement (en plus du masquage commun) → [Set, basculer(ids, masquer)]
const planMasquesIciLire = () => { try { return planMasquesIciNorm(JSON.parse(window.localStorage.getItem(PLAN_MASQUES_ICI_CLE) || '[]')); } catch (e) { return []; } };
function usePlanMasquesIci() {
  const [L, setL] = useState(planMasquesIciLire); useEffect(() => { const f = () => setL(planMasquesIciLire()); window.addEventListener('oenotrack-plan-masques', f); return () => window.removeEventListener('oenotrack-plan-masques', f); }, []);
  const basculer = (ids, masquer) => { const S = new Set(planMasquesIciLire()); ids.forEach((id) => (masquer ? S.add(id) : S.delete(id))); try { if (S.size) window.localStorage.setItem(PLAN_MASQUES_ICI_CLE, JSON.stringify(planMasquesIciNorm([...S]))); else window.localStorage.removeItem(PLAN_MASQUES_ICI_CLE); window.dispatchEvent(new CustomEvent('oenotrack-plan-masques')); } catch (e) { /* ignoré */ } };
  return [useMemo(() => new Set(L), [L]), basculer];
}
function PlanMasquesSheet({ ids, onClose }) {
  const { db, R, act, showCont } = useApp(); const lect = useLectureSeule('cuverie'); const [ici, basculerIci] = usePlanMasquesIci();
  const conts = (ids || []).map((id) => (db.contenants || []).find((c) => c && c.id === id)).filter((c) => c && (contHorsPlan(c) || ici.has(c.id))); const multi = (db.sites || []).length > 1;
  useEffect(() => { if (!conts.length) onClose(); }, [conts.length]);
  const remettre = (L) => { basculerIci(L, false); const C = L.filter((id) => conts.some((c) => c.id === id && contHorsPlan(c))); if (C.length && !lect) act((d) => contsPlanMasquer(d, C, false), L.length > 1 ? 'Contenants remis sur le plan.' : 'Contenant remis sur le plan.'); };
  return (
    <Sheet title="Contenants masqués du plan" sub="Ils restent dans les cartes, la liste et tous les formulaires ; seul le plan de cave ne les dessine pas." onClose={onClose}
      footer={<><Btn onClick={onClose}>Fermer</Btn>{!lect && conts.length > 1 ? <Btn kind="primary" onClick={() => remettre(conts.map((c) => c.id))} data-plan-remettre-tout="">{`👁 Tout remettre sur le plan (${conts.length})`}</Btn> : null}</>}>
      <div data-plan-masques-liste={conts.length}>
        <Tbl rows={conts} onRow={(c) => showCont(c.id)} empty="Aucun contenant masqué." cols={[
          { h: 'Nom', r: (c) => <span className="inline-flex items-center gap-2"><ContainerGlyph db={db} R={R} c={c} width={22} /><b translate="no">{c.nom}</b>{ici.has(c.id) ? <Chip>cet appareil</Chip> : null}</span> },
          ...(multi ? [{ h: 'Site', r: (c) => <span translate="no">{siteName(db, c.siteId)}</span> }] : []),
          { h: 'Zone', cls: 'hm', r: (c) => { const zid = contZoneId(db, c); const zn = zid ? ((siteDe(db, c.siteId) || {}).zones || []).find((q) => q.id === zid) : null; return zn ? <span translate="no">{zn.label}</span> : '—'; } },
          { h: 'Volume actuel', cls: 'r', r: (c) => <span className="num">{fmtL(R.contVol[c.id] || 0)}</span> },
          { h: '', r: (c) => (lect && contHorsPlan(c) ? null : <Btn size="sm" onClick={(e) => { e.stopPropagation(); remettre([c.id]); }} data-plan-remettre={c.id}>👁 Remettre sur le plan</Btn>) },
        ]} />
      </div>
    </Sheet>
  );
}
function ZoneRangerSheet({ ids, onClose }) {
  const { db, act } = useApp(); const creerLieu = useCreerLieu(); const lect = useLectureSeule('cuverie');
  const conts = (ids || []).map((id) => (db.contenants || []).find((c) => c.id === id)).filter(Boolean);
  const sites = uniq(conts.map((c) => c.siteId)); const st = sites.length === 1 ? siteDe(db, sites[0]) : null;
  const Z = ((st && st.zones) || []).filter(Boolean);
  const actuelles = uniq(conts.map((c) => contZoneId(db, c) || ZONE_AUCUNE));
  const [v, setV] = useState(actuelles.length === 1 ? actuelles[0] : '');
  const [lib, setLib] = useState('');
  if (!conts.length) return null;
  const save = () => {
    if (!v) return fail('Choisissez une zone.', { champ: 'zoneId' });
    const r = act((d) => {
      let zid = v;
      if (v === '_nouvelle') {
        if (!lib.trim()) return fail('Donnez un nom à la nouvelle zone.', { champ: 'zoneLibelle' });
        const rz = zoneSave(d, sites[0], { label: lib, couleur: ZONE_COLORS[Z.length % ZONE_COLORS.length], x: null, y: null, w: 320, h: 200 }); if (!rz.ok) return rz; zid = rz.id;
      }
      return contsZoneSet(d, conts.map((c) => c.id), zid);
    }, v === ZONE_AUCUNE ? 'Contenant(s) placé(s) hors zone.' : 'Contenant(s) rangé(s) dans la zone.');
    if (r.ok) onClose(); return r;
  };
  const choix = (id, label, couleur, extra) => (
    <button key={id} type="button" role="radio" aria-checked={v === id} onClick={() => setV(id)} className={cx('btn justify-start', v === id && 'btn-primary')} data-zone-ranger={id} {...extra}>
      {couleur ? <span className="swatch" style={{ background: couleur }} aria-hidden="true" /> : null}{label}
    </button>
  );
  return (
    <FormSheet title="Ranger dans une zone" sub="Zone du plan de cave : le contenant y est placé et l’encadré de la zone le suit." onClose={onClose} onSave={save} readOnly={lect}>
      <div className="flex flex-wrap gap-1 text-sm" data-zone-ranger-conts=""><span className="text-ink2">Contenant(s) :</span>{conts.map((c) => <Chip key={c.id}><span translate="no">{c.nom}</span></Chip>)}</div>
      {sites.length > 1 ? <Notice tone="info" title="Plusieurs sites">Une zone ne regroupe que des contenants d’un même site : seul « Hors zone » est possible pour cette sélection.</Notice> : null}
      <Group label="Zone" champ="zoneId">
        <div className="grid gap-1.5" role="radiogroup" aria-label="Zone" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,170px),1fr))' }}>
          {Z.map((z) => choix(z.id, <span translate="no">{z.label || '—'}</span>, z.couleur || '#9AA39B'))}
          {choix(ZONE_AUCUNE, 'Hors zone')}
          {st && !lect ? choix('_nouvelle', '＋ Nouvelle zone', null, { 'data-zone-ranger-nouvelle': '', ...(creerLieu.possible ? { title: 'Créer la zone dans Paramètres › Lieux, avec ces contenants', onClick: () => { onClose(); creerLieu.ouvrir({ quoi: 'zone', siteId: st.id, preset: { contenants: conts.map((c) => c.id) } }); } } : {}) }) : null}
        </div>
        {st && !Z.length ? <span className="help block">Ce site n’a pas encore de zone : créez-en une ici (salle, quai, chai à fûts…).</span> : null}
      </Group>
      {v === '_nouvelle' ? <Field label="Nom de la nouvelle zone" champ="zoneLibelle"><TI value={lib} onChange={setLib} autoFocus placeholder="ex. Cuverie, Chai à fûts…" aria-label="Nom de la nouvelle zone" data-zone-ranger-libelle="" /></Field> : null}
    </FormSheet>
  );
}

/* ---------- création en lot ---------- */
function ContLotForm({ siteId, onClose }) {
  const { db, act } = useApp();
  const type0 = (db.lists.typesContenant.find((x) => x.forme === 'fut') || db.lists.typesContenant[0] || {}).id;
  const [f, set, setF] = useDraft(() => ({ type: type0, matiere: (db.lists.matieres.find((m) => m.finition === 'bois') || db.lists.matieres[0] || {}).id, volMax: '', siteId: siteId && siteId !== 'all' ? siteId : (db.sites[0] || {}).id, zoneId: '', fabricant: '', annee: '', notes: '', fut: futDraft(null),
    mode: 'serie', prefixe: `${lbl(db, 'typesContenant', type0)} `, debut: '1', chiffres: '2', suffixe: '', nombre: '10', liste: '', comps: [] }));
  const bois = contEstBois(db, { type: f.type, matiere: f.matiere });
  const serie = useMemo(() => (f.mode === 'serie' ? contNomsSerie(db, { prefixe: f.prefixe, debut: f.debut, chiffres: f.chiffres, suffixe: f.suffixe, nombre: f.nombre }) : null), [db, f.mode, f.prefixe, f.debut, f.chiffres, f.suffixe, f.nombre]);
  const noms = f.mode === 'serie' ? (serie.noms || []) : contNomsListe(f.liste);
  const ctl = useMemo(() => (noms.length ? contNomsControle(db, noms) : null), [db, noms.join('\n')]);
  const peutComps = compPossible(db, f.type); const comps = peutComps ? f.comps : []; const setComp = (i, v) => setF((x) => ({ ...x, comps: x.comps.map((y, k) => (k === i ? v : y)) })); // 0.181.0-alpha.1 : compartiments de chaque contenant
  const save = () => {
    if (f.mode === 'serie' && serie.erreur) { act(() => fail(serie.erreur, { champ: 'nombre' })); return; }
    const s = { type: f.type, matiere: f.matiere, volMax: f.volMax, siteId: f.siteId, zoneId: f.zoneId, fabricant: f.fabricant, annee: f.annee, notes: f.notes, statut: 'actif', ...(bois ? { fut: f.fut } : {}), ...(comps.length ? { compVolumes: comps.map(num), volMax: sum(comps, num) } : {}) };
    const r = act((d) => contsCreerLot(d, s, noms), `${noms.length} contenant(s) créé(s).`); if (r && r.ok) onClose();
  };
  return (
    <FormSheet wide title="Plusieurs contenants identiques" sub="Mêmes caractéristiques pour tous : seul le nom change (fûts, barriques, cuves d’une même série…)." onClose={onClose} onSave={save} saveLabel={noms.length ? `Créer ${noms.length} contenant(s)` : 'Créer'} disabled={!noms.length || (ctl && !ctl.ok)}>
      <div data-cont-lot="">
        <G><Field label="Type (forme du dessin)"><SI value={f.type} onChange={(v) => setF((x) => ({ ...x, type: v, prefixe: x.prefixe === `${lbl(db, 'typesContenant', x.type)} ` ? `${lbl(db, 'typesContenant', v)} ` : x.prefixe }))} options={opts(db, 'typesContenant')} aria-label="Type de contenant" /></Field><Field label="Matière (couleur, finition)"><SI value={f.matiere} onChange={(v) => set('matiere', v)} options={opts(db, 'matieres')} aria-label="Matière" /></Field></G>
        <G><Field label="Capacité (hL)"><VI disabled={comps.length > 0} value={comps.length ? String(sum(comps, num) || '') : f.volMax} onChange={(v) => set('volMax', v)} placeholder="ex. 2,28" aria-label="Capacité de chaque contenant" /></Field><Field label={bois ? 'Tonnelier' : 'Fabricant'}><TI value={f.fabricant} onChange={(v) => set('fabricant', v)} aria-label={bois ? 'Tonnelier' : 'Fabricant'} /></Field></G>
        <G><Field label="Site de cuverie"><SI value={f.siteId} onChange={(v) => setF((x) => ({ ...x, siteId: v, zoneId: '' }))} options={db.sites.map((s) => ({ value: s.id, label: s.nom }))} aria-label="Site de cuverie" /></Field><ZoneChoix siteId={f.siteId} value={f.zoneId} onChange={(v) => set('zoneId', v)} /></G>
        <G><Field label="Année de fabrication"><NI value={f.annee} onChange={(v) => set('annee', v)} placeholder="ex. 2024" aria-label="Année de fabrication" /></Field><div /></G>
        {peutComps ? <div className="mb-3" data-champ="comps" data-cont-lot-comps={comps.length}><Check checked={comps.length > 0} onChange={(on) => set('comps', on ? ['', ''] : [])} label="Plusieurs compartiments dans chaque contenant" />
          {comps.length ? <div className="mt-2 flex flex-wrap items-end gap-2">{comps.map((v, i) => <div key={i} className="w-32"><Field label={`Compartiment ${i + 1} (hL)`} champ={`comps.${i}.volMax`}><VI value={v} onChange={(y) => setComp(i, y)} aria-label={`Capacité du compartiment ${i + 1} (hL)`} data-cont-lot-comp={i} /></Field></div>)}
            {comps.length < COMP_MAX ? <Btn size="sm" onClick={() => set('comps', [...f.comps, f.comps[f.comps.length - 1] || ''])} data-cont-lot-comp-ajouter="">＋ Compartiment</Btn> : null}{comps.length > 2 ? <Btn size="sm" kind="ghost" onClick={() => set('comps', f.comps.slice(0, -1))} aria-label="Retirer le dernier compartiment">✕</Btn> : null}</div> : null}</div> : null}
        {bois ? <FutChamps v={f.fut} onChange={(p) => setF((x) => ({ ...x, fut: { ...x.fut, ...p } }))} /> : null}
        <Group label="Noms des contenants">
          <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Façon de nommer">{[['serie', 'Préfixe + numéro'], ['liste', 'Liste de noms']].map(([k, l]) => <button key={k} type="button" className={cx('btn btn-sm', f.mode === k && 'btn-primary')} aria-pressed={f.mode === k} onClick={() => set('mode', k)} data-cont-lot-mode={k}>{l}</button>)}</div>
          {f.mode === 'serie' ? <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,120px),1fr))' }}>
            <Field label="Préfixe"><TI value={f.prefixe} onChange={(v) => set('prefixe', v)} aria-label="Préfixe" data-cont-lot-prefixe="" /></Field>
            <Field label="Premier n°"><NI value={f.debut} onChange={(v) => set('debut', v)} aria-label="Premier numéro" data-cont-lot-debut="" /></Field>
            <Field label="Chiffres"><NI value={f.chiffres} onChange={(v) => set('chiffres', v)} aria-label="Nombre de chiffres" /></Field>
            <Field label="Suffixe"><TI value={f.suffixe} onChange={(v) => set('suffixe', v)} aria-label="Suffixe" /></Field>
            <Field label="Nombre" champ="nombre"><NI value={f.nombre} onChange={(v) => set('nombre', v)} aria-label="Nombre de contenants" data-cont-lot-nombre="" /></Field>
          </div> : <Field label="Un nom par ligne" champ="noms"><TA value={f.liste} onChange={(v) => set('liste', v)} rows={6} placeholder={'B-101\nB-102\nB-103'} aria-label="Liste des noms" data-cont-lot-liste="" /></Field>}
          <div className="mt-2 text-sm" data-cont-lot-apercu="" aria-live="polite">
            {f.mode === 'serie' && serie.erreur ? <Notice tone="bad">{serie.erreur}</Notice> : null}
            {noms.length ? <div><b>{`${noms.length} contenant(s) :`}</b> <span translate="no">{noms.slice(0, 12).join(', ')}{noms.length > 12 ? ` … ${noms[noms.length - 1]}` : ''}</span></div> : <span className="text-ink2">Aucun nom pour l’instant.</span>}
            {serie && serie.sautes && serie.sautes.length ? <div className="text-ink2" data-cont-lot-sautes={serie.sautes.length}><span>{`Déjà utilisés, sautés (${serie.sautes.length}) :`}</span> <span translate="no">{serie.sautes.slice(0, 8).join(', ')}{serie.sautes.length > 8 ? '…' : ''}</span></div> : null}
            {ctl && !ctl.ok ? <div className="mt-1"><Notice tone="bad">{ctl.msg}</Notice></div> : null}
          </div>
        </Group>
        <Field label="Notes (pour tous)"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} aria-label="Notes" /></Field>
      </div>
    </FormSheet>
  );
}

/* ---------- filtre par zone (retenu sur cet appareil) ---------- */
const CUVERIE_ZONES_KEY = 'oenotrack-cuverie-zones';
function cuverieZonesLire(siteId) { try { const o = JSON.parse(window.localStorage.getItem(CUVERIE_ZONES_KEY) || '{}'); return Array.isArray(o && o[siteId]) ? o[siteId] : []; } catch (e) { return []; } }
function cuverieZonesGarder(siteId, sel) { try { const o = JSON.parse(window.localStorage.getItem(CUVERIE_ZONES_KEY) || '{}') || {}; if (sel && sel.length) o[siteId] = sel; else delete o[siteId]; window.localStorage.setItem(CUVERIE_ZONES_KEY, JSON.stringify(o)); } catch (e) { /* ignoré */ } }
// pastilles des zones d'un site : plusieurs choix, « Site entier » (tout), « Hors zone »
function ZonesFiltre({ site, sel, onChange, onNouvelle }) {
  const { db } = useApp(); const Z = ((site && site.zones) || []).filter(Boolean);
  const plus = onNouvelle ? <Btn size="sm" onClick={onNouvelle} title="Nouvelle zone du plan (salle, quai, chai à fûts…) et ses contenants" data-zone-nouvelle="">＋ Zone</Btn> : null; // 0.72.0-alpha.2
  if (!Z.length) return plus ? <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm no-print" data-zones-filtre={site.id} data-zones-aucune=""><span className="text-ink2">Zones du plan : aucune.</span>{plus}</div> : null;
  const cs = (db.contenants || []).filter((c) => c.siteId === site.id && c.statut !== 'archive' && !c.compDe); // 0.144.0-alpha.1 : un compartiment suit la zone de son cadre
  const nb = (zid) => cs.filter((c) => (contZoneId(db, c) || ZONE_HORS) === zid).length; const nHors = nb(ZONE_HORS);
  const basc = (id) => onChange(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm no-print" role="group" aria-label={`Zones du site ${site.nom}`} data-zones-filtre={site.id}>
      <span className="text-ink2">Zones :</span>
      <button type="button" className={cx('chip', !sel.length && 'font-bold')} aria-pressed={!sel.length} onClick={() => onChange([])} data-zone-filtre="tout">Site entier</button>
      {Z.map((z) => <button key={z.id} type="button" className={cx('chip chip-c', sel.includes(z.id) && 'font-bold')} style={{ '--c': z.couleur || '#9AA39B' }} aria-pressed={sel.includes(z.id)} onClick={() => basc(z.id)} data-zone-filtre={z.id}><span translate="no">{z.label || '—'}</span>{` · ${nb(z.id)}`}</button>)}
      {nHors ? <button type="button" className={cx('chip', sel.includes(ZONE_HORS) && 'font-bold')} aria-pressed={sel.includes(ZONE_HORS)} onClick={() => basc(ZONE_HORS)} data-zone-filtre={ZONE_HORS}>{`Hors zone · ${nHors}`}</button> : null}
      {plus}
    </div>
  );
}
