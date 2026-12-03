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

/* ---------- création en lot ---------- */
function ContLotForm({ siteId, onClose }) {
  const { db, act } = useApp();
  const type0 = (db.lists.typesContenant.find((x) => x.forme === 'fut') || db.lists.typesContenant[0] || {}).id;
  const [f, set, setF] = useDraft(() => ({ type: type0, matiere: (db.lists.matieres.find((m) => m.finition === 'bois') || db.lists.matieres[0] || {}).id, volMax: '', siteId: siteId && siteId !== 'all' ? siteId : (db.sites[0] || {}).id, zoneId: '', fabricant: '', annee: '', notes: '', fut: futDraft(null),
    mode: 'serie', prefixe: `${lbl(db, 'typesContenant', type0)} `, debut: '1', chiffres: '2', suffixe: '', nombre: '10', liste: '' }));
  const bois = contEstBois(db, { type: f.type, matiere: f.matiere });
  const serie = useMemo(() => (f.mode === 'serie' ? contNomsSerie(db, { prefixe: f.prefixe, debut: f.debut, chiffres: f.chiffres, suffixe: f.suffixe, nombre: f.nombre }) : null), [db, f.mode, f.prefixe, f.debut, f.chiffres, f.suffixe, f.nombre]);
  const noms = f.mode === 'serie' ? (serie.noms || []) : contNomsListe(f.liste);
  const ctl = useMemo(() => (noms.length ? contNomsControle(db, noms) : null), [db, noms.join('\n')]);
  const save = () => {
    if (f.mode === 'serie' && serie.erreur) { act(() => fail(serie.erreur, { champ: 'nombre' })); return; }
    const s = { type: f.type, matiere: f.matiere, volMax: f.volMax, siteId: f.siteId, zoneId: f.zoneId, fabricant: f.fabricant, annee: f.annee, notes: f.notes, statut: 'actif', ...(bois ? { fut: f.fut } : {}) };
    const r = act((d) => contsCreerLot(d, s, noms), `${noms.length} contenant(s) créé(s).`); if (r && r.ok) onClose();
  };
  return (
    <FormSheet wide title="Plusieurs contenants identiques" sub="Mêmes caractéristiques pour tous : seul le nom change (fûts, barriques, cuves d’une même série…)." onClose={onClose} onSave={save} saveLabel={noms.length ? `Créer ${noms.length} contenant(s)` : 'Créer'} disabled={!noms.length || (ctl && !ctl.ok)}>
      <div data-cont-lot="">
        <G><Field label="Type (forme du dessin)"><SI value={f.type} onChange={(v) => setF((x) => ({ ...x, type: v, prefixe: x.prefixe === `${lbl(db, 'typesContenant', x.type)} ` ? `${lbl(db, 'typesContenant', v)} ` : x.prefixe }))} options={opts(db, 'typesContenant')} aria-label="Type de contenant" /></Field><Field label="Matière (couleur, finition)"><SI value={f.matiere} onChange={(v) => set('matiere', v)} options={opts(db, 'matieres')} aria-label="Matière" /></Field></G>
        <G><Field label="Capacité (hL)"><VI value={f.volMax} onChange={(v) => set('volMax', v)} placeholder="ex. 2,28" aria-label="Capacité de chaque contenant" /></Field><Field label={bois ? 'Tonnelier' : 'Fabricant'}><TI value={f.fabricant} onChange={(v) => set('fabricant', v)} aria-label={bois ? 'Tonnelier' : 'Fabricant'} /></Field></G>
        <G><Field label="Site de cuverie"><SI value={f.siteId} onChange={(v) => setF((x) => ({ ...x, siteId: v, zoneId: '' }))} options={db.sites.map((s) => ({ value: s.id, label: s.nom }))} aria-label="Site de cuverie" /></Field><ZoneChoix siteId={f.siteId} value={f.zoneId} onChange={(v) => set('zoneId', v)} /></G>
        <G><Field label="Année de fabrication"><NI value={f.annee} onChange={(v) => set('annee', v)} placeholder="ex. 2024" aria-label="Année de fabrication" /></Field><div /></G>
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
function ZonesFiltre({ site, sel, onChange }) {
  const { db } = useApp(); const Z = ((site && site.zones) || []).filter(Boolean); if (!Z.length) return null;
  const cs = (db.contenants || []).filter((c) => c.siteId === site.id && c.statut !== 'archive');
  const nb = (zid) => cs.filter((c) => (contZoneId(db, c) || ZONE_HORS) === zid).length; const nHors = nb(ZONE_HORS);
  const basc = (id) => onChange(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm no-print" role="group" aria-label={`Zones du site ${site.nom}`} data-zones-filtre={site.id}>
      <span className="text-ink2">Zones :</span>
      <button type="button" className={cx('chip', !sel.length && 'font-bold')} aria-pressed={!sel.length} onClick={() => onChange([])} data-zone-filtre="tout">Site entier</button>
      {Z.map((z) => <button key={z.id} type="button" className={cx('chip chip-c', sel.includes(z.id) && 'font-bold')} style={{ '--c': z.couleur || '#9AA39B' }} aria-pressed={sel.includes(z.id)} onClick={() => basc(z.id)} data-zone-filtre={z.id}><span translate="no">{z.label || '—'}</span>{` · ${nb(z.id)}`}</button>)}
      {nHors ? <button type="button" className={cx('chip', sel.includes(ZONE_HORS) && 'font-bold')} aria-pressed={sel.includes(ZONE_HORS)} onClick={() => basc(ZONE_HORS)} data-zone-filtre={ZONE_HORS}>{`Hors zone · ${nHors}`}</button> : null}
    </div>
  );
}
