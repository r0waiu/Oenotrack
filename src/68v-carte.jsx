/* ============ CARTE DU CADASTRE ET AIRES DES AOC (0.55.0-alpha.1) ============
   Vignoble › Parcelles : section « 🗺 Carte du cadastre » (CarteCadastre) — communes de l'exploitation, téléchargement ou mise à jour
   proposés (après confirmation : code de la commune vers Etalab, emprise vers l'IGN), import d'un fichier, recherche par référence,
   carte MapLibre (fond neutre ; fond IGN si un administrateur l'a activé), parcelle cadastrale → créer, relier, appellation proposée.
   Paramètres › Données & application › « 🗺 Carte & cadastre » (CarteReglagesView) : fond IGN (administrateurs), communes, sources.
   Données publiques gardées sur cet appareil (IndexedDB « oenotrack-carto »), jamais dans la base. Moteur : 16xa-carto.js. */

/* ---------- cache de l'appareil ---------- */
const CARTO_IDB = 'oenotrack-carto';
function cartoIdb() { return new Promise((res, rej) => { if (typeof indexedDB === 'undefined') { rej(new Error('Stockage de l’appareil indisponible.')); return; } const r = indexedDB.open(CARTO_IDB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('donnees'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function cartoCache(mode, k, v) {
  const b = await cartoIdb();
  return new Promise((res, rej) => { const tx = b.transaction('donnees', mode === 'lire' ? 'readonly' : 'readwrite'); const st = tx.objectStore('donnees'); const q = mode === 'lire' ? st.get(k) : mode === 'ecrire' ? st.put(v, k) : st.delete(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
// octets (éventuellement compressés en gzip) → JSON
async function cartoOctetsJson(buf) {
  const b = new Uint8Array(buf); let t;
  if (b[0] === 0x1f && b[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne sait pas décompresser le fichier (.gz) : décompressez-le d’abord.'); t = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } else t = new TextDecoder().decode(b);
  return JSON.parse(t);
}
async function cartoTelecharger(url) { let r; try { r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch (e) { throw new Error('Service injoignable (réseau).'); } if (!r.ok) throw new Error(`Réponse du service : ${r.status}.`); return r; }
const cartoMillesime = async () => cadMillesimeDernier(await (await cartoTelecharger(cadListeUrl())).text());
async function cartoCommunesDep(dep) {
  const m = await cartoMillesime(); if (!m) throw new Error('Millésime du cadastre introuvable.');
  const x = cadCommunesLire(await cartoOctetsJson(await (await cartoTelecharger(cadUrlCommunesDep(m, dep))).arrayBuffer())); if (!x.ok) throw new Error(x.msg);
  await cartoCache('ecrire', `dep:${String(dep).toUpperCase()}`, { communes: x.communes.map((c) => ({ code: c.code, nom: c.nom, bbox: c.bbox })), millesime: m, le: new Date().toISOString() }).catch(() => {}); return x.communes;
}
// cadastre (Etalab) puis aires AOC (IGN, par pages) d'une commune ; les aires manquantes ne bloquent pas le cadastre
async function cartoCommuneTelecharger(code, nom) {
  const m = await cartoMillesime(); if (!m) throw new Error('Millésime du cadastre introuvable.');
  const x = cadParcellesLire(await cartoOctetsJson(await (await cartoTelecharger(cadUrlParcelles(m, code))).arrayBuffer()), code); if (!x.ok) throw new Error(x.msg);
  let aires = null; let airesErreur = '';
  if (x.bbox) { try { aires = []; for (let i = 0; i < 20; i += 1) { const a = cadAiresLire(await (await cartoTelecharger(cadUrlAires(x.bbox, aires.length))).json()); if (!a.ok) throw new Error(a.msg); aires.push(...a.aires); if (!a.aires.length || aires.length >= a.total) break; } } catch (e) { aires = null; airesErreur = e.message || String(e); } }
  const v = { code: String(code).toUpperCase(), nom: nom || code, millesime: m, le: new Date().toISOString(), parcelles: x.parcelles, bbox: x.bbox, aires, airesErreur, source: 'telechargement' };
  await cartoCache('ecrire', `commune:${v.code}`, v); return v;
}
async function cartoCommuneImporter(code, nom, file) {
  if (file.size > 80 * 1024 * 1024) throw new Error('Fichier trop volumineux (80 Mo au plus).');
  const x = cadParcellesLire(await cartoOctetsJson(await file.arrayBuffer()), code); if (!x.ok) throw new Error(x.msg);
  const m = (String(file.name).match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || todayISO(); const old = await cartoCache('lire', `commune:${String(code).toUpperCase()}`).catch(() => null);
  const v = { code: String(code).toUpperCase(), nom: nom || code, millesime: m, le: new Date().toISOString(), parcelles: x.parcelles, bbox: x.bbox, aires: old ? old.aires : null, source: 'fichier' };
  await cartoCache('ecrire', `commune:${v.code}`, v); return v;
}

/* ---------- MapLibre (bibliothèque vérifiée, chargée à la demande) ---------- */
let _cartoML = null;
async function cartoCss() {
  if (document.getElementById('oenotrack-maplibre-css')) return;
  if (bibLocal()) { const l = document.createElement('link'); l.id = 'oenotrack-maplibre-css'; l.rel = 'stylesheet'; l.href = bibUrl('maplibreCss'); document.head.appendChild(l); return; }
  const r = await fetch(bibUrl('maplibreCss'), { mode: 'cors', credentials: 'omit' }); const o = await r.arrayBuffer(); if ((await bibEmpreinte256(o)) !== BIB_TABLE.maplibreCss.sha256) throw bibErreur('maplibreCss', 'modifie');
  const s = document.createElement('style'); s.id = 'oenotrack-maplibre-css'; s.textContent = new TextDecoder().decode(o); document.head.appendChild(s);
}
function cartoMaplibre() {
  if (_cartoML) return _cartoML;
  _cartoML = (async () => { await bibScript('maplibre', () => !!window.maplibregl); const w = await bibModuleUrl('maplibreWorker'); if (window.maplibregl.setWorkerUrl) window.maplibregl.setWorkerUrl(w); await cartoCss(); return window.maplibregl; })().catch((e) => { _cartoML = null; throw e; });
  return _cartoML;
}
const cartoAttribution = (c, fond) => [`${CARTO_SOURCES.cadastre.label}${c && c.millesime ? ` (${fmtDate(c.millesime)})` : ''}`, c && c.aires ? CARTO_SOURCES.aoc.label : '', fond ? CARTO_SOURCES.fond.label : ''].filter(Boolean);
function CarteVue({ commune, expl, fond, airesVisibles, selection, onClic }) {
  const ref = useRef(null); const carte = useRef(null); const [err, setErr] = useState('');
  const cadGeo = useMemo(() => ({ type: 'FeatureCollection', features: ((commune && commune.parcelles) || []).map((p) => ({ type: 'Feature', properties: { idu: p.idu }, geometry: p.geo })) }), [commune]);
  const airesGeo = useMemo(() => ({ type: 'FeatureCollection', features: ((commune && commune.aires) || []).map((a) => ({ type: 'Feature', properties: { denoms: a.denoms.join(', ') }, geometry: a.geo })) }), [commune]);
  useEffect(() => {
    let fini = false; let m = null;
    cartoMaplibre().then((ML) => {
      if (fini || !ref.current) return;
      const sources = { cadastre: { type: 'geojson', data: cadGeo }, aires: { type: 'geojson', data: airesGeo }, expl: { type: 'geojson', data: expl }, ...(fond ? { fond: { type: 'raster', tiles: [cartoTuileUrl(fond)], tileSize: 256, maxzoom: 19 } } : {}) };
      const layers = [{ id: 'fond-neutre', type: 'background', paint: { 'background-color': '#f3f0e8' } }, ...(fond ? [{ id: 'fond', type: 'raster', source: 'fond' }] : []),
        { id: 'aires', type: 'fill', source: 'aires', layout: { visibility: airesVisibles ? 'visible' : 'none' }, paint: { 'fill-color': '#7b4f9e', 'fill-opacity': 0.12 } },
        { id: 'cad-clic', type: 'fill', source: 'cadastre', paint: { 'fill-color': '#000', 'fill-opacity': 0.001 } }, { id: 'cad-trait', type: 'line', source: 'cadastre', paint: { 'line-color': fond ? '#ffffff' : '#9a9384', 'line-width': 0.6 } },
        { id: 'expl', type: 'fill', source: 'expl', paint: { 'fill-color': '#8c2f45', 'fill-opacity': 0.45 } }, { id: 'expl-trait', type: 'line', source: 'expl', paint: { 'line-color': '#5e1f2e', 'line-width': 1.5 } },
        { id: 'selection', type: 'line', source: 'cadastre', filter: ['==', ['get', 'idu'], selection || ''], paint: { 'line-color': '#d97706', 'line-width': 3 } }];
      try {
        m = new ML.Map({ container: ref.current, style: { version: 8, sources, layers }, bounds: commune && commune.bbox ? [[commune.bbox[0], commune.bbox[1]], [commune.bbox[2], commune.bbox[3]]] : undefined, attributionControl: false, maxZoom: 19 });
        m.addControl(new ML.AttributionControl({ compact: false, customAttribution: cartoAttribution(commune, fond) })); m.addControl(new ML.NavigationControl({ showCompass: false }));
        m.on('click', 'cad-clic', (e) => { const f = e.features && e.features[0]; if (f) onClic(f.properties.idu); });
        m.on('error', () => {}); carte.current = m; setErr('');
      } catch (e) { setErr('La carte ne peut pas s’afficher sur cet appareil (WebGL indisponible) : cherchez les parcelles par leur référence.'); }
    }).catch((e) => { if (!fini) setErr(`Carte indisponible : ${e.message || e}`); });
    return () => { fini = true; if (m) m.remove(); carte.current = null; };
  }, [commune, fond, cadGeo, airesGeo]);
  useEffect(() => { const m = carte.current; if (m && m.getSource && m.isStyleLoaded()) { const s = m.getSource('expl'); if (s) s.setData(expl); } }, [expl]);
  useEffect(() => { const m = carte.current; if (m && m.getLayer && m.getLayer('aires')) m.setLayoutProperty('aires', 'visibility', airesVisibles ? 'visible' : 'none'); }, [airesVisibles]);
  useEffect(() => { const m = carte.current; if (m && m.getLayer && m.getLayer('selection')) m.setFilter('selection', ['==', ['get', 'idu'], selection || '']); }, [selection]);
  return (<div data-carte="">{err ? <Notice tone="warn">{err}</Notice> : null}
    <div ref={ref} className="carte-cadastre" style={{ height: 420, borderRadius: 8, overflow: 'hidden', display: err ? 'none' : 'block' }} role="img" aria-label="Carte du cadastre" />
    <p className="help mt-1" data-carte-sources="">{cartoAttribution(commune, fond).join(' · ')} — {CARTO_SOURCES.cadastre.licence}.</p></div>);
}

/* ---------- parcelle cadastrale choisie ---------- */
function CadParcellePanneau({ f, commune, onClose }) {
  const { db, act } = useApp(); const lect = useLectureSeule('params');
  const liee = (db.parcelles || []).find((p) => p.cadastreRef && p.cadastreRef.idu === f.idu);
  const denoms = useMemo(() => (commune && commune.aires ? cadAiresAuPoint(commune.aires, cadCentre(f.geo)) : null), [commune, f]);
  const props = useMemo(() => (denoms ? cadAppellationsPour(db, denoms) : []), [db, denoms]);
  const [nom, setNom] = useState(cadRefTexte(f)); const [cru, setCru] = useState(''); const [rel, setRel] = useState(''); const [surf, setSurf] = useState(false);
  const libres = (db.parcelles || []).filter((p) => !p.cadastreRef);
  const opt = { millesime: commune && commune.millesime };
  const appliquer = (x) => act((d) => { let appId = x.appId; if (!appId && x.refId) { const r = appellationDepuisRef(d, x.refId); if (!r.ok) return r; appId = ((d.lists.appellations || []).find((a) => a.ref && a.ref.id === x.refId) || {}).id; }
    const p = d.parcelles.find((y) => y.id === liee.id); parcelleAireNoter(d, p.id, denoms); return parcelleSave(d, { ...p, appellationId: appId, niveau: '' }, p.id); }, 'Appellation de la parcelle enregistrée (à vérifier).');
  return (
    <div className="card mt-3 p-3" data-cad-parcelle={f.idu}>
      <div className="flex flex-wrap items-center gap-2"><b translate="no">{`${commune ? commune.nom : ''} · ${cadRefTexte(f)}`}</b>{hasNum(f.contenance) ? <Chip>{`${fmt(cadSurfaceAres(f), 2)} a`}</Chip> : null}{liee ? <Chip tone="ok">{`reliée à « ${liee.nom} »`}</Chip> : null}<span className="ml-auto" /><Btn size="sm" kind="ghost" onClick={onClose}>Fermer</Btn></div>
      {denoms === null ? <p className="help mt-2">Aires des AOC non téléchargées pour cette commune.</p> : denoms.length ? <div className="mt-2" data-cad-aires="">
        <div className="lbl">Aires AOC à cet emplacement (indicatives)</div>
        <ul className="space-y-1">{props.map((x) => <li key={x.denom} className="flex flex-wrap items-center gap-2"><span translate="no">{x.denom}</span>
          {liee && !lect && (x.appId || x.refId) ? <Btn size="sm" onClick={() => appliquer(x)} data-cad-appellation={x.denom}>{x.appId ? 'Utiliser pour la parcelle' : 'Ajouter et utiliser'}</Btn> : null}</li>)}</ul>
        <p className="help">{CARTO_SOURCES.aoc.note} À vérifier.</p></div> : <p className="help mt-2" data-cad-aires-aucune="">Aucune aire AOC numérisée à cet emplacement (la Champagne n’est pas couverte) : choisissez l’appellation à la main.</p>}
      {lect ? null : liee ? <div className="mt-2"><Btn size="sm" kind="ghost" onClick={() => act((d) => parcelleCadastreDelier(d, liee.id), 'Parcelle déliée du cadastre.')} data-cad-delier="">Délier</Btn></div> : <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
        <div className="card p-3" data-cad-creer=""><div className="lbl">Nouvelle parcelle</div>
          <Field label="Nom"><TI value={nom} onChange={setNom} aria-label="Nom de la parcelle" /></Field><Field label="Cru (village)"><CruSelect value={cru} onChange={setCru} allowAdd={false} /></Field>
          <Btn kind="primary" size="sm" onClick={() => act((d) => parcelleDepuisCadastre(d, f, { nom, cruId: cru }, opt), 'Parcelle créée depuis le cadastre.')} data-cad-creer-ok="">＋ Créer la parcelle</Btn></div>
        {libres.length ? <div className="card p-3" data-cad-relier=""><div className="lbl">Relier à une parcelle existante</div>
          <Field label="Parcelle"><SI value={rel} onChange={setRel} options={libres.map((p) => ({ value: p.id, label: `${p.nom} · ${cruName(db, p.cruId)}` }))} placeholder="Choisir…" aria-label="Parcelle à relier" /></Field>
          <Check checked={surf} onChange={setSurf} label="Reprendre la surface cadastrale" />
          <div className="mt-2"><Btn size="sm" disabled={!rel} onClick={() => act((d) => parcelleCadastreLier(d, rel, f, { ...opt, surface: surf }), 'Parcelle reliée au cadastre.')} data-cad-relier-ok="">Relier</Btn></div></div> : null}
      </div>}
    </div>
  );
}

/* ---------- Vignoble › Parcelles : carte du cadastre ---------- */
function CarteCadastre() {
  const { db, act, confirm, toast } = useApp(); const lect = useLectureSeule('params'); const reg = cartoReglage(db);
  const codes = Object.keys(reg.communes).sort((a, b) => String(reg.communes[a].nom).localeCompare(String(reg.communes[b].nom), 'fr'));
  const [code, setCode] = useState(codes[0] || ''); const [loc, setLoc] = useState(null); const [occupe, setOccupe] = useState(''); const [ajout, setAjout] = useState(false);
  const [q, setQ] = useState(''); const [sel, setSel] = useState(''); const [aires, setAires] = useState(true); const [ver, setVer] = useState(0);
  useEffect(() => { if (!code && codes[0]) setCode(codes[0]); }, [codes.join()]);
  useEffect(() => { let ok = true; setLoc(null); setSel(''); if (code) cartoCache('lire', `commune:${code}`).then((v) => { if (ok) setLoc(v || false); }).catch(() => { if (ok) setLoc(false); }); return () => { ok = false; }; }, [code, ver]);
  const expl = useMemo(() => cartoParcellesGeo(db), [db]); const maj = loc ? cartoMajProposee(loc, todayISO(), (reg.communes[code] || {}).millesime) : null;
  const telecharger = async (c, nom) => {
    if (!(await confirm({ title: 'Télécharger les données publiques de la commune ?', body: `Œnotrack va télécharger le cadastre de ${nom || c} (Etalab : seul le code de la commune est envoyé) et les aires des AOC viticoles sur son emprise (IGN). Rien d’autre ne quitte cet appareil ; les données restent sur cet appareil.`, ok: 'Télécharger' }))) return;
    setOccupe(c); try { const v = await cartoCommuneTelecharger(c, nom); act((d) => cartoCommuneNoter(d, { code: v.code, nom: v.nom, millesime: v.millesime, aires: v.aires ? v.le : '' }), v.airesErreur ? `Cadastre téléchargé ; aires AOC indisponibles (${v.airesErreur}).` : `Cadastre et aires AOC téléchargés (${fmt(v.parcelles.length)} parcelles).`); setCode(v.code); setVer((x) => x + 1); setAjout(false); }
    catch (e) { toast(`Téléchargement impossible : ${e.message || e}`, 'bad'); } finally { setOccupe(''); }
  };
  const importer = async (file) => { if (!file || !code) return; setOccupe(code); try { const v = await cartoCommuneImporter(code, (reg.communes[code] || {}).nom, file); act((d) => cartoCommuneNoter(d, { code: v.code, nom: v.nom, millesime: v.millesime }), `Cadastre importé (${fmt(v.parcelles.length)} parcelles).`); setVer((x) => x + 1); } catch (e) { toast(`Import impossible : ${e.message || e}`, 'bad'); } finally { setOccupe(''); } };
  const trouves = useMemo(() => { if (!loc || !q.trim()) return []; const k = q.trim().toUpperCase().replace(/\s+/g, ' '); const [s, n] = k.split(' '); return loc.parcelles.filter((p) => (n ? p.section === s && String(Number(p.numero)) === String(Number(n)) : p.section === s || cadRefTexte(p).includes(k))).slice(0, 30); }, [loc, q]);
  const fSel = loc && sel ? loc.parcelles.find((p) => p.idu === sel) : null;
  return (
    <Sec title="🗺 Carte du cadastre" data-carte-cadastre="">
      <Aide id="carte-cadastre" resume="Contours, références et surfaces des parcelles depuis le cadastre public ; aires des AOC proposées.">
        <span>Les données publiques d’une commune (cadastre Etalab, aires des AOC de l’INAO diffusées par l’IGN) sont téléchargées à la demande et gardées sur cet appareil ; seuls le code de la commune et son emprise sont envoyés. Les parcelles de l’exploitation reliées au cadastre gardent leur contour, leur référence et leur surface dans la base. La carte s’affiche sur un fond neutre ; le fond IGN (plan, photographie aérienne) s’active dans Paramètres › Carte & cadastre. L’appellation déduite d’une aire est une proposition à vérifier : la délimitation officielle est celle de l’INAO.</span>
      </Aide>
      <div className="flex flex-wrap items-end gap-2">
        {codes.length ? <Field label="Commune"><SI plain value={code} onChange={setCode} options={codes.map((c) => ({ value: c, label: `${reg.communes[c].nom} (${c})` }))} aria-label="Commune de la carte" /></Field> : <p className="help">Aucune commune : ajoutez celle de vos parcelles.</p>}
        {lect ? null : <Btn onClick={() => setAjout(!ajout)} data-carte-commune-ajout="">＋ Commune</Btn>}
      </div>
      {ajout ? <CarteCommuneAjout onChoix={(c, nom) => telecharger(c, nom)} occupe={!!occupe} /> : null}
      {code ? <div className="mt-3" data-carte-commune={code}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {loc ? <span data-carte-etat=""><span>{`Cadastre du ${fmtDate(loc.millesime)}`}</span>{' · '}<span>{`${fmt(loc.parcelles.length)} parcelles`}</span>{' · '}<span>{loc.aires ? `${fmt(loc.aires.length)} aire(s) AOC` : 'aires AOC non téléchargées'}</span>{' · '}<span>{`sur cet appareil depuis le ${fmtDate(String(loc.le).slice(0, 10))}`}</span></span> : loc === false ? <span>Données de la commune absentes de cet appareil.</span> : null}
          {lect ? null : <><Btn size="sm" disabled={!!occupe} onClick={() => telecharger(code, (reg.communes[code] || {}).nom)} data-carte-telecharger="">{occupe === code ? 'Téléchargement…' : loc ? '⬇ Mettre à jour' : '⬇ Télécharger'}</Btn>
            <label className="btn btn-sm cursor-pointer">Importer un fichier…<input type="file" accept=".json,.geojson,.gz,application/json,application/gzip" className="hidden" onChange={(e) => { importer(e.target.files[0]); e.target.value = ''; }} data-carte-importer="" /></label></>}
        </div>
        {maj && maj.proposee && loc ? <div data-carte-maj=""><Notice tone="info" title="Mise à jour proposée">{maj.raison === 'millesime' ? 'Un cadastre plus récent a été téléchargé sur un autre appareil.' : `Données téléchargées il y a ${fmt(maj.jours)} jours : le cadastre est mis à jour chaque trimestre.`}</Notice></div> : null}
        {loc ? <>
          <div className="mt-2 flex flex-wrap items-center gap-2"><input className="inp" style={{ width: 'auto', flex: '1 1 200px' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Section et numéro (ex. AB 12)" aria-label="Chercher une parcelle cadastrale" data-cad-recherche="" />
            {loc.aires ? <Check checked={aires} onChange={setAires} label="Aires des AOC" /> : null}</div>
          {trouves.length ? <ul className="mt-1 flex flex-wrap gap-1" data-cad-resultats="">{trouves.map((p) => <li key={p.idu}><button type="button" className="chip" onClick={() => setSel(p.idu)} data-cad-resultat={p.idu} translate="no">{cadRefTexte(p)}</button></li>)}</ul> : null}
          <div className="mt-2"><CarteVue commune={loc} expl={expl} fond={reg.fondIgn ? reg.fond : ''} airesVisibles={aires} selection={sel} onClic={setSel} /></div>
          {fSel ? <CadParcellePanneau key={fSel.idu} f={fSel} commune={loc} onClose={() => setSel('')} /> : null}
        </> : null}
      </div> : null}
    </Sec>
  );
}
// ajout d'une commune : code INSEE saisi, ou recherche dans les communes du département (fichier public, sur confirmation)
function CarteCommuneAjout({ onChoix, occupe }) {
  const { confirm, toast } = useApp(); const [codeS, setCodeS] = useState(''); const [dep, setDep] = useState(''); const [L, setL] = useState(null); const [q, setQ] = useState(''); const [charge, setCharge] = useState(false);
  const chercher = async () => {
    if (!cadDepValide(dep)) { toast('Département invalide (ex. 51, 2A, 974).', 'bad'); return; }
    const c = await cartoCache('lire', `dep:${dep.toUpperCase()}`).catch(() => null); if (c) { setL(c.communes); return; }
    if (!(await confirm({ title: 'Télécharger la liste des communes ?', body: `Liste publique des communes du département ${dep.toUpperCase()} (Etalab) : seul le numéro du département est envoyé.`, ok: 'Télécharger' }))) return;
    setCharge(true); try { setL(await cartoCommunesDep(dep)); } catch (e) { toast(`Liste indisponible : ${e.message || e}`, 'bad'); } finally { setCharge(false); }
  };
  const R = (L || []).filter((c) => !q.trim() || norm(c.nom).includes(norm(q)) || c.code.startsWith(q.trim())).slice(0, 40);
  return (
    <div className="card mt-2 p-3" data-carte-ajout="">
      <div className="flex flex-wrap items-end gap-2"><Field label="Code INSEE de la commune"><TI value={codeS} onChange={setCodeS} placeholder="ex. 51230" aria-label="Code INSEE" /></Field>
        <Btn disabled={occupe || !cadInseeValide(codeS)} onClick={() => onChoix(codeS.trim().toUpperCase(), '')} data-carte-code-ok="">⬇ Télécharger</Btn></div>
      <div className="mt-2 flex flex-wrap items-end gap-2"><Field label="ou chercher dans le département"><TI value={dep} onChange={setDep} placeholder="ex. 51" aria-label="Département" /></Field><Btn disabled={charge} onClick={chercher} data-carte-dep="">{charge ? 'Chargement…' : 'Chercher'}</Btn></div>
      {L ? <><input className="inp mt-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom de la commune" aria-label="Nom de la commune" />
        <ul className="mt-1 flex flex-wrap gap-1">{R.map((c) => <li key={c.code}><button type="button" className="chip" disabled={occupe} onClick={() => onChoix(c.code, c.nom)} data-carte-commune-choix={c.code} translate="no">{`${c.nom} (${c.code})`}</button></li>)}</ul></> : null}
    </div>
  );
}

/* ---------- Paramètres › Carte & cadastre ---------- */
function CarteReglagesView() {
  const { db, act, uid, secu } = useApp(); const reg = cartoReglage(db); const admin = !secu || estAdmin(db, uid); const lect = useLectureSeule('params');
  return (
    <div className="space-y-4" data-carte-reglages="">
      <Sec title="Fond de carte IGN">
        <p className="help">Par défaut, la carte s’affiche sur un fond neutre et n’appelle aucun service. Activé, le fond IGN (plan ou photographie aérienne) envoie à l’IGN la zone affichée à chaque déplacement de la carte.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3"><Check checked={reg.fondIgn} disabled={!admin || lect} onChange={(v) => act((d) => cartoFondSet(d, v, uid), v ? 'Fond de carte IGN activé.' : 'Fond de carte IGN désactivé.')} label="Activer le fond de carte IGN pour toute l’équipe" />
          {reg.fondIgn ? <SI plain value={reg.fond} onChange={(v) => act((d) => cartoFondSet(d, true, uid, v), 'Fond de carte choisi.')} options={CARTO_FONDS.map((x) => ({ value: x.id, label: x.label }))} aria-label="Fond de carte" /> : null}</div>
        {!admin ? <p className="help" data-carte-admin="">Réservé aux administrateurs.</p> : null}
        {reg.le ? <p className="help">{`Réglé le ${fmtDate(String(reg.le).slice(0, 10))}.`}</p> : null}
      </Sec>
      <Sec title="Communes de la carte">
        <Tbl rows={Object.keys(reg.communes).map((c) => ({ code: c, ...reg.communes[c] }))} empty="Aucune commune : ajoutez-en depuis Vignoble › Parcelles." cols={[
          { h: 'Commune', r: (c) => <span translate="no">{`${c.nom} (${c.code})`}</span> }, { h: 'Cadastre du', r: (c) => (c.millesime ? fmtDate(c.millesime) : '—') }, { h: 'Téléchargé le', r: (c) => (c.le ? fmtDate(String(c.le).slice(0, 10)) : '—') },
          { h: '', r: (c) => (lect ? null : <Btn size="sm" kind="ghost" onClick={() => { cartoCache('suppr', `commune:${c.code}`).catch(() => {}); act((d) => cartoCommuneRetirer(d, c.code), 'Commune retirée.'); }} data-carte-retirer={c.code}>Retirer</Btn>) }]} />
      </Sec>
      <Sec title="Sources et licences"><ul className="space-y-1 text-sm" data-carte-licences="">{Object.values(CARTO_SOURCES).map((s) => <li key={s.label}><b>{s.label}</b>{` — ${s.licence}`}{s.note ? <span className="help">{` ${s.note}`}</span> : null}</li>)}</ul></Sec>
    </div>
  );
}
