/* ============ CARTE DU CADASTRE ET AIRES DES AOC (0.55.0-alpha.1) ============
   Vignoble › Parcelles : section « 🗺 Carte du cadastre » (CarteCadastre) — communes de l'exploitation, téléchargement ou mise à jour
   proposés (après confirmation : code de la commune vers Etalab, emprise vers l'IGN), import d'un fichier, recherche par référence,
   carte MapLibre (fond neutre ; fond IGN choisi sur la carte, 0.57.0-alpha.1), parcelle cadastrale → créer, relier, appellation proposée ;
   0.57.0-alpha.1 : sélection de plusieurs parcelles cadastrales pour une parcelle culturale (CadPanier), détection à la création d'une
   parcelle (ParcelleCadastreDetect, 43-pickers). Paramètres › Données & application › « 🗺 Carte & cadastre » (CarteReglagesView) : fond IGN,
   communes, sources.
   Données publiques gardées sur cet appareil (IndexedDB « oenotrack-carto »), jamais dans la base. Moteur : 16xa-carto.js. */

/* ---------- cache de l'appareil ---------- */
const CARTO_IDB = 'oenotrack-carto';
function cartoIdb() { return new Promise((res, rej) => { if (typeof indexedDB === 'undefined') { rej(new Error('Stockage de l’appareil indisponible.')); return; } const r = indexedDB.open(CARTO_IDB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('donnees'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function cartoCache(mode, k, v) {
  const b = await cartoIdb();
  return new Promise((res, rej) => { const tx = b.transaction('donnees', mode === 'lire' ? 'readonly' : 'readwrite'); const st = tx.objectStore('donnees'); const q = mode === 'lire' ? st.get(k) : mode === 'ecrire' ? st.put(v, k) : st.delete(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    tx.oncomplete = () => b.close(); tx.onabort = () => b.close(); }); // 0.85.0-alpha.1 (audit de stabilité) : connexion refermée après chaque transaction
}
// 0.58.0-alpha.2 (audit A15) : décompression lue par morceaux, arrêtée au-delà de 200 Mo (un petit .gz piégé ne remplit plus la mémoire)
const CARTO_GZ_MAX = 200 * 1024 * 1024;
async function cartoGunzip(b, max) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne sait pas décompresser le fichier (.gz) : décompressez-le d’abord.');
  const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(); const parts = []; let n = 0; const lim = max || CARTO_GZ_MAX;
  for (;;) { const x = await r.read(); if (x.done) break; n += x.value.length; if (n > lim) { r.cancel().catch(() => null); throw new Error('Fichier trop volumineux une fois décompressé (200 Mo au plus).'); } parts.push(x.value); }
  const out = new Uint8Array(n); let o = 0; parts.forEach((p) => { out.set(p, o); o += p.length; }); return out;
}
const cartoOctets = async (buf) => { const b = new Uint8Array(buf); return b[0] === 0x1f && b[1] === 0x8b ? cartoGunzip(b) : b; };
// octets (éventuellement compressés en gzip) → JSON
async function cartoOctetsJson(buf) { return JSON.parse(new TextDecoder().decode(await cartoOctets(buf))); }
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
  // 0.58.0-alpha.2 (audit A15) : fichier importé vérifié par la garde des importations (type réel : JSON), après décompression bornée
  const b = await cartoOctets(await file.arrayBuffer()); const nomF = String(file.name || 'cadastre.json').replace(/\.gz$/i, '') || 'cadastre.json';
  let g; try { g = await gardeAnalyser(b, /\.(geo)?json$/i.test(nomF) ? nomF : `${nomF}.json`, 'sauvegarde', GARDE_OUTILS); } catch (e) { g = { statut: 'refuse', raisons: ['vérification impossible (fichier illisible)'] }; }
  if (g.statut === 'refuse') throw new Error(`Fichier refusé : ${(g.raisons || [])[0] || 'type non accepté'}.`);
  let j; try { j = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new Error('Fichier illisible : GeoJSON attendu.'); }
  const x = cadParcellesLire(j, code); if (!x.ok) throw new Error(x.msg);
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
// centrer et zoomer sur une emprise [ouest, sud, est, nord] (parcelle localisée)
function cartoCentrer(m, b) { try { if (m && b) m.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 60, maxZoom: 18, duration: 600 }); } catch (e) { /* carte pas prête */ } }
const cartoAttribution = (c, fond) => [`${CARTO_SOURCES.cadastre.label}${c && c.millesime ? ` (${fmtDate(c.millesime)})` : ''}`, c && c.aires ? CARTO_SOURCES.aoc.label : '', fond ? CARTO_SOURCES.fond.label : ''].filter(Boolean);
// 0.58.0-alpha.1 : couleurs contrastées selon le fond (cartoCouleurs, 16xa) ; parcelle de l'exploitation localisée (cible : { id, bbox, n })
function CarteVue({ commune, expl, fond, airesVisibles, selection, panier, onClic, cible, onExpl }) {
  const ref = useRef(null); const carte = useRef(null); const [err, setErr] = useState('');
  const cadGeo = useMemo(() => ({ type: 'FeatureCollection', features: ((commune && commune.parcelles) || []).map((p) => ({ type: 'Feature', properties: { idu: p.idu }, geometry: p.geo })) }), [commune]);
  const airesGeo = useMemo(() => ({ type: 'FeatureCollection', features: ((commune && commune.aires) || []).map((a) => ({ type: 'Feature', properties: { denoms: a.denoms.join(', ') }, geometry: a.geo })) }), [commune]);
  useEffect(() => {
    let fini = false; let m = null;
    cartoMaplibre().then((ML) => {
      if (fini || !ref.current) return;
      const sources = { cadastre: { type: 'geojson', data: cadGeo }, aires: { type: 'geojson', data: airesGeo }, expl: { type: 'geojson', data: expl }, ...(fond ? { fond: { type: 'raster', tiles: [cartoTuileUrl(fond)], tileSize: 256, maxzoom: 19 } } : {}) };
      const C = cartoCouleurs(fond); const vis = airesVisibles ? 'visible' : 'none';
      const layers = [{ id: 'fond-neutre', type: 'background', paint: { 'background-color': CARTO_COULEURS.neutre.fond } }, ...(fond ? [{ id: 'fond', type: 'raster', source: 'fond' }] : []),
        { id: 'aires', type: 'fill', source: 'aires', layout: { visibility: vis }, paint: { 'fill-color': C.aire, 'fill-opacity': fond === 'ortho' ? 0.18 : 0.12 } },
        { id: 'aires-trait', type: 'line', source: 'aires', layout: { visibility: vis }, paint: { 'line-color': C.aire, 'line-width': 1.2, 'line-dasharray': [3, 2] } },
        { id: 'cad-clic', type: 'fill', source: 'cadastre', paint: { 'fill-color': '#000', 'fill-opacity': 0.001 } },
        ...(C.cadastreHalo ? [{ id: 'cad-halo', type: 'line', source: 'cadastre', paint: { 'line-color': C.cadastreHalo, 'line-width': C.largeur + 1.4, 'line-opacity': 0.55 } }] : []),
        { id: 'cad-trait', type: 'line', source: 'cadastre', paint: { 'line-color': C.cadastre, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, C.largeur * 0.6, 17, C.largeur * 1.4] } },
        { id: 'expl', type: 'fill', source: 'expl', paint: { 'fill-color': C.expl, 'fill-opacity': fond === 'ortho' ? 0.38 : 0.45 } }, { id: 'expl-trait', type: 'line', source: 'expl', paint: { 'line-color': C.explTrait, 'line-width': 1.8 } },
        { id: 'panier', type: 'fill', source: 'cadastre', filter: ['in', ['get', 'idu'], ['literal', panier || []]], paint: { 'fill-color': C.panier, 'fill-opacity': 0.4 } },
        { id: 'selection-halo', type: 'line', source: 'cadastre', filter: ['==', ['get', 'idu'], selection || ''], paint: { 'line-color': C.selectionHalo, 'line-width': 6 } },
        { id: 'selection', type: 'line', source: 'cadastre', filter: ['==', ['get', 'idu'], selection || ''], paint: { 'line-color': C.selection, 'line-width': 3 } },
        { id: 'expl-cible-halo', type: 'line', source: 'expl', filter: ['==', ['get', 'id'], (cible && cible.id) || ''], paint: { 'line-color': C.selectionHalo, 'line-width': 7 } },
        { id: 'expl-cible', type: 'line', source: 'expl', filter: ['==', ['get', 'id'], (cible && cible.id) || ''], paint: { 'line-color': C.selection, 'line-width': 3.5 } }];
      try {
        m = new ML.Map({ container: ref.current, style: { version: 8, sources, layers }, bounds: commune && commune.bbox ? [[commune.bbox[0], commune.bbox[1]], [commune.bbox[2], commune.bbox[3]]] : undefined, attributionControl: false, maxZoom: 19 });
        m.addControl(new ML.AttributionControl({ compact: false, customAttribution: cartoAttribution(commune, fond) })); m.addControl(new ML.NavigationControl({ showCompass: false }));
        m.on('click', 'cad-clic', (e) => { const f = e.features && e.features[0]; if (f) onClic(f.properties.idu); });
        if (onExpl) m.on('click', 'expl', (e) => { const f = e.features && e.features[0]; if (f && f.properties && f.properties.id) onExpl(f.properties.id); });
        m.on('error', () => {}); carte.current = m; setErr('');
        if (cible && cible.bbox) m.once('load', () => cartoCentrer(m, cible.bbox));
      } catch (e) { setErr('La carte ne peut pas s’afficher sur cet appareil (WebGL indisponible) : cherchez les parcelles par leur référence.'); }
    }).catch((e) => { if (!fini) setErr(`Carte indisponible : ${e.message || e}`); });
    return () => { fini = true; if (m) m.remove(); carte.current = null; };
  }, [commune, fond, cadGeo, airesGeo]);
  useEffect(() => { const m = carte.current; if (m && m.getSource && m.isStyleLoaded()) { const s = m.getSource('expl'); if (s) s.setData(expl); } }, [expl]);
  useEffect(() => { const m = carte.current; if (m && m.getLayer && m.getLayer('aires')) m.setLayoutProperty('aires', 'visibility', airesVisibles ? 'visible' : 'none'); }, [airesVisibles]);
  useEffect(() => { const m = carte.current; if (m && m.getLayer && m.getLayer('selection')) ['selection', 'selection-halo'].forEach((k) => m.setFilter(k, ['==', ['get', 'idu'], selection || ''])); }, [selection]);
  useEffect(() => { const m = carte.current; if (!m || !m.getLayer || !m.getLayer('expl-cible')) return; ['expl-cible', 'expl-cible-halo'].forEach((k) => m.setFilter(k, ['==', ['get', 'id'], (cible && cible.id) || ''])); if (cible && cible.bbox) cartoCentrer(m, cible.bbox); }, [cible && cible.id, cible && cible.n]);
  useEffect(() => { const m = carte.current; if (m && m.getLayer && m.getLayer('panier')) m.setFilter('panier', ['in', ['get', 'idu'], ['literal', panier || []]]); }, [(panier || []).join()]);
  return (<div data-carte="">{err ? <Notice tone="warn">{err}</Notice> : null}
    <div ref={ref} className="carte-cadastre" style={{ height: 420, borderRadius: 8, overflow: 'hidden', display: err ? 'none' : 'block' }} role="img" aria-label="Carte du cadastre" data-carte-cible={(cible && cible.id) || ''} />
    <p className="help mt-1" data-carte-sources="">{cartoAttribution(commune, fond).join(' · ')} — {CARTO_SOURCES.cadastre.licence}.</p></div>);
}

/* ---------- parcelle cadastrale choisie ---------- */
function CadParcellePanneau({ f, commune, onClose, panier, onPanier }) {
  const { db, act } = useApp(); const lect = useLectureSeule('params'); const suppr = useSupprimer();
  const liee = parcelleDuCadastre(db, f.idu, null); const dansPanier = (panier || []).includes(f.idu);
  const denoms = useMemo(() => (commune && commune.aires ? cadAiresAuPoint(commune.aires, cadCentre(f.geo)) : null), [commune, f]);
  const props = useMemo(() => (denoms ? cadAppellationsPour(db, denoms) : []), [db, denoms]);
  const [nom, setNom] = useState(cadRefTexte(f)); const [cru, setCru] = useState(''); const [rel, setRel] = useState(''); const [surf, setSurf] = useState(false);
  const libres = (db.parcelles || []).filter((p) => p && !p.masque); // 0.57.0-alpha.1 : une parcelle culturale peut regrouper plusieurs parcelles cadastrales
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
      {lect ? null : liee ? <div className="mt-2"><Btn size="sm" kind="ghost" onClick={() => suppr(`Délier ${cadRefTexte(f)} de « ${liee.nom} » ?`, (d) => parcelleCadastreRetirer(d, liee.id, f.idu), 'Parcelle cadastrale retirée de la parcelle.', { ok: 'Délier', corps: 'La parcelle garde ses autres références ; son contour et sa référence cadastrale sont réécrits.' })} data-cad-delier="">Délier</Btn></div> : <>
        <div className="mt-2"><Btn size="sm" onClick={() => onPanier(f)} data-cad-panier-ajouter={f.idu}>{dansPanier ? '✓ Dans la sélection (retirer)' : '＋ Ajouter à la sélection (plusieurs numéros)'}</Btn></div> <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
        <div className="card p-3" data-cad-creer=""><div className="lbl">Nouvelle parcelle</div>
          <Field label="Nom"><TI value={nom} onChange={setNom} aria-label="Nom de la parcelle" /></Field><Field label="Cru (village)"><CruSelect value={cru} onChange={setCru} allowAdd={false} /></Field>
          <Btn kind="primary" size="sm" onClick={() => act((d) => parcelleDepuisCadastre(d, f, { nom, cruId: cru }, opt), 'Parcelle créée depuis le cadastre.')} data-cad-creer-ok="">＋ Créer la parcelle</Btn></div>
        {libres.length ? <div className="card p-3" data-cad-relier=""><div className="lbl">Relier à une parcelle existante</div>
          <Field label="Parcelle"><SI value={rel} onChange={setRel} options={libres.map((p) => ({ value: p.id, label: `${p.nom} · ${cruName(db, p.cruId)}` }))} placeholder="Choisir…" aria-label="Parcelle à relier" /></Field>
          <Check checked={surf} onChange={setSurf} label="Reprendre la surface cadastrale (somme des parcelles cadastrales reliées)" />
          <div className="mt-2"><Btn size="sm" disabled={!rel} onClick={() => act((d) => parcelleCadastreAjouter(d, rel, f, { ...opt, surface: surf }), 'Parcelle cadastrale ajoutée à la parcelle.')} data-cad-relier-ok="">Relier</Btn></div></div> : null}
      </div></>}
    </div>
  );
}

/* ---------- Vignoble › Parcelles : carte du cadastre ---------- */
function CarteCadastre({ cible, onCible }) {
  const { db, act, confirm, toast } = useApp(); const lect = useLectureSeule('params'); const reg = cartoReglage(db);
  const codes = Object.keys(reg.communes).sort((a, b) => String(reg.communes[a].nom).localeCompare(String(reg.communes[b].nom), 'fr'));
  const [code, setCode] = useState(codes[0] || ''); const [loc, setLoc] = useState(null); const [occupe, setOccupe] = useState(''); const [ajout, setAjout] = useState(false);
  const [q, setQ] = useState(''); const [sel, setSel] = useState(''); const [aires, setAires] = useState(true); const [ver, setVer] = useState(0); const [panier, setPanier] = useState([]);
  const basculerPanier = (f) => setPanier((L) => (L.includes(f.idu) ? L.filter((x) => x !== f.idu) : [...L, f.idu]));
  useEffect(() => { if (!code && codes[0]) setCode(codes[0]); }, [codes.join()]);
  // 0.58.0-alpha.1 : parcelle de la liste localisée → commune de ses parcelles cadastrales, carte centrée, contour mis en évidence
  useEffect(() => { if (cible && cible.commune && cible.commune !== code) setCode(cible.commune); }, [cible && cible.id, cible && cible.n]);
  const cibleP = cible ? (db.parcelles || []).find((p) => p.id === cible.id) : null;
  useEffect(() => { let ok = true; setLoc(null); setSel(''); setPanier([]); if (code) cartoCache('lire', `commune:${code}`).then((v) => { if (ok) setLoc(v || false); }).catch(() => { if (ok) setLoc(false); }); return () => { ok = false; }; }, [code, ver]);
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
    <Sec title="🗺 Carte du cadastre" data-carte-cadastre="" id="carte-cadastre">
      <Aide id="carte-cadastre" resume="Contours, références et surfaces des parcelles depuis le cadastre public ; aires des AOC proposées.">
        <span>Les données publiques d’une commune (cadastre Etalab, aires des AOC de l’INAO diffusées par l’IGN) sont téléchargées à la demande et gardées sur cet appareil ; seuls le code de la commune et son emprise sont envoyés. Les parcelles de l’exploitation reliées au cadastre gardent leur contour, leur référence et leur surface dans la base. La carte s’affiche sur un fond neutre ; le fond IGN (plan, photographie aérienne) se choisit sur la carte. L’appellation déduite d’une aire est une proposition à vérifier : la délimitation officielle est celle de l’INAO.</span>
      </Aide>
      <div className="flex flex-wrap items-end gap-2">
        {codes.length ? <Field label="Commune"><SI plain value={code} onChange={setCode} options={uniq([...codes, code].filter(Boolean)).map((c) => ({ value: c, label: reg.communes[c] ? `${reg.communes[c].nom} (${c})` : c }))} aria-label="Commune de la carte" /></Field> : <p className="help">Aucune commune : ajoutez celle de vos parcelles.</p>}
        {lect ? null : <Btn onClick={() => setAjout(!ajout)} data-carte-commune-ajout="">＋ Commune</Btn>}
      </div>
      {ajout ? <CarteCommuneAjout onChoix={(c, nom) => telecharger(c, nom)} occupe={!!occupe} /> : null}
      {code ? <div className="mt-3" data-carte-commune={code}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {loc ? <span data-carte-etat=""><span>{`Cadastre du ${fmtDate(loc.millesime)}`}</span>{' · '}<span>{`${fmt(loc.parcelles.length)} parcelles`}</span>{' · '}<span>{loc.aires ? `${fmt(loc.aires.length)} aire(s) AOC` : 'aires AOC non téléchargées'}</span>{' · '}<span>{`sur cet appareil depuis le ${fmtDate(String(loc.le).slice(0, 10))}`}</span></span> : loc === false ? <span>Données de la commune absentes de cet appareil.</span> : null}
          {lect ? null : <><Btn size="sm" disabled={!!occupe} onClick={() => telecharger(code, (reg.communes[code] || {}).nom)} data-carte-telecharger="">{occupe === code ? 'Téléchargement…' : loc ? '⬇ Mettre à jour' : '⬇ Télécharger'}</Btn>
            <label className="btn btn-sm cursor-pointer">Importer un fichier…<input type="file" accept=".json,.geojson,.gz,application/json,application/gzip" className="hidden" onChange={(e) => { importer(e.target.files[0]); e.target.value = ''; }} data-carte-importer="" /></label></>}
        </div>
        {maj && maj.proposee && loc ? <div data-carte-maj=""><Notice tone="info" title="Mise à jour proposée">{maj.raison === 'millesime' ? 'Un cadastre plus récent a été téléchargé sur un autre appareil.' : maj.raison === 'aires' ? 'Les aires des AOC n’ont pas été téléchargées : relancez « Mettre à jour » pour les afficher.' : `Données téléchargées il y a ${fmt(maj.jours)} jours : le cadastre est mis à jour chaque trimestre.`}</Notice></div> : null}
        {loc ? <>
          <div className="mt-2 flex flex-wrap items-center gap-2"><input className="inp" style={{ width: 'auto', flex: '1 1 200px' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Section et numéro (ex. AB 12)" aria-label="Chercher une parcelle cadastrale" data-cad-recherche="" />
            {loc.aires ? <Check checked={aires} onChange={setAires} label="Aires des AOC" /> : null}</div>
          {trouves.length ? <ul className="mt-1 flex flex-wrap gap-1" data-cad-resultats="">{trouves.map((p) => <li key={p.idu}><button type="button" className="chip" onClick={() => setSel(p.idu)} data-cad-resultat={p.idu} translate="no">{cadRefTexte(p)}</button></li>)}</ul> : null}
          <CarteFondChoix />
          {cibleP ? <div className="mt-2 flex flex-wrap items-center gap-2 text-sm" data-carte-localisee={cibleP.id}><span>📍</span><b>{cibleP.nom}</b><span translate="no">{parcelleCadastreRefs(cibleP).map((r) => cadRefTexte(r)).join(', ')}</span>{onCible ? <Btn size="sm" kind="ghost" onClick={() => onCible(null)}>Ne plus mettre en évidence</Btn> : null}</div> : null}
          <div className="mt-2"><CarteVue commune={loc} expl={expl} fond={reg.fondIgn ? reg.fond : ''} airesVisibles={aires} selection={sel} panier={panier} onClic={setSel} cible={cible && loc && (!cible.commune || cible.commune === code) ? cible : null} onExpl={onCible ? (id) => onCible({ ...parcelleCarteCible(db, id), n: Date.now() }) : undefined} /></div>
          {fSel ? <CadParcellePanneau key={fSel.idu} f={fSel} commune={loc} onClose={() => setSel('')} panier={panier} onPanier={basculerPanier} /> : null}
          {panier.length ? <CadPanier commune={loc} idus={panier} onRetirer={(idu) => setPanier((L) => L.filter((x) => x !== idu))} onFini={() => setPanier([])} /> : null}
        </> : null}
      </div> : null}
    </Sec>
  );
}
// 0.57.0-alpha.1 : fond de carte choisi ici (neutre, plan IGN, photographie aérienne) — réglage commun, droit d'écriture sur les paramètres ;
// la première activation d'un fond IGN demande confirmation (l'IGN reçoit la zone affichée)
function CarteFondChoix() {
  const { db, act, uid, confirm } = useApp(); const lect = useLectureSeule('params'); const reg = cartoReglage(db); const v = reg.fondIgn ? reg.fond : 'neutre';
  const choisir = async (x) => { if (x === v) return; if (x !== 'neutre' && !reg.fondIgn && !(await confirm({ title: 'Afficher un fond de carte IGN ?', body: 'Le plan ou la photographie aérienne viennent de la Géoplateforme de l’IGN : à chaque déplacement, la zone affichée lui est demandée (aucune autre donnée). Le choix vaut pour toute l’équipe ; revenez au fond neutre à tout moment.', ok: 'Afficher le fond IGN' }))) return;
    act((d) => cartoFondSet(d, x !== 'neutre', uid, x === 'neutre' ? undefined : x), x === 'neutre' ? 'Fond neutre (aucun service appelé).' : `Fond de carte : ${CARTO_FONDS.find((y) => y.id === x).label}.`); };
  return (<div className="mt-2 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Fond de carte" data-carte-fond={v}><span className="text-ink2">Fond de carte</span>
    {[['neutre', 'Neutre'], ...CARTO_FONDS.map((x) => [x.id, x.label])].map(([id, l]) => <Btn key={id} size="sm" kind={v === id ? 'primary' : undefined} aria-pressed={v === id} disabled={lect} onClick={() => choisir(id)} data-carte-fond-choix={id}>{l}</Btn>)}</div>);
}
// 0.57.0-alpha.1 : sélection de plusieurs parcelles cadastrales → une parcelle culturale (nouvelle, ou ajoutées à une parcelle existante)
function CadPanier({ commune, idus, onRetirer, onFini }) {
  const { db, act } = useApp(); const F = idus.map((i) => commune.parcelles.find((p) => p.idu === i)).filter(Boolean); const tot = sum(F, (f) => num(f.contenance) || 0);
  const [nom, setNom] = useState(''); const [cru, setCru] = useState(''); const [rel, setRel] = useState(''); const opt = { millesime: commune.millesime };
  const creer = () => { const r = act((d) => parcelleDepuisCadastre(d, F, { nom: nom || F.map((f) => cadRefTexte(f)).join(', ').slice(0, 80), cruId: cru }, opt), `Parcelle créée avec ${F.length} parcelle(s) cadastrale(s).`); if (r && r.ok) onFini(); };
  const ajouter = () => { const r = act((d) => { for (const f of F) { const x = parcelleCadastreAjouter(d, rel, f, { ...opt, surface: true }); if (!x.ok) return x; } return okr(); }, `${F.length} parcelle(s) cadastrale(s) ajoutée(s).`); if (r && r.ok) onFini(); };
  return (<div className="card mt-3 p-3" data-cad-panier="">
    <div className="lbl">{`Sélection : ${F.length} parcelle(s) cadastrale(s) · ${fmt(tot / 100, 2)} a`}</div>
    <ul className="mt-1 flex flex-wrap gap-1">{F.map((f) => <li key={f.idu}><button type="button" className="chip" onClick={() => onRetirer(f.idu)} title="Retirer de la sélection" translate="no">{`${cadRefTexte(f)} ✕`}</button></li>)}</ul>
    <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
      <div className="card p-3"><div className="lbl">Nouvelle parcelle culturale</div><Field label="Nom"><TI value={nom} onChange={setNom} placeholder={F.length ? cadRefTexte(F[0]) : ''} aria-label="Nom de la parcelle" /></Field><Field label="Cru (village)"><CruSelect value={cru} onChange={setCru} allowAdd={false} /></Field>
        <Btn kind="primary" size="sm" onClick={creer} data-cad-panier-creer="">＋ Créer la parcelle</Btn></div>
      {(db.parcelles || []).length ? <div className="card p-3"><div className="lbl">Ajouter à une parcelle existante</div><Field label="Parcelle"><SI value={rel} onChange={setRel} options={(db.parcelles || []).filter((p) => p && !p.masque).map((p) => ({ value: p.id, label: `${p.nom} · ${cruName(db, p.cruId)}` }))} placeholder="Choisir…" aria-label="Parcelle à compléter" /></Field>
        <Btn size="sm" disabled={!rel} onClick={ajouter} data-cad-panier-ajouter-ok="">Ajouter</Btn></div> : null}
    </div>
    <Btn size="sm" kind="ghost" className="mt-2" onClick={onFini}>Vider la sélection</Btn>
  </div>);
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

/* ---------- 0.57.0-alpha.1 : formulaire d'une parcelle — cadastre de la commune du cru et parcelles cadastrales détectées ----------
   Commune : code INSEE du cru (crus[].insee), sinon retrouvée par son nom dans le fichier public des communes du département (sur
   confirmation) ; cadastre de la commune proposé au téléchargement s'il n'est pas sur l'appareil ; propositions : références saisies dans
   « Référence cadastrale » (cochées), parcelles de l'aire AOC de l'appellation choisie (à cocher) ; validation manuelle, rien d'imposé. */
function ParcelleCadastreDetect({ f, id, onChoix, onTexte }) {
  const suppr = useSupprimer();
  const { db, act, confirm, toast } = useApp(); const lect = useLectureSeule('params'); const cru = (db.crus || []).find((c) => c.id === f.cruId) || null;
  const insee = cruInsee(db, f.cruId); const [loc, setLoc] = useState(null); const [occupe, setOccupe] = useState(false); const [ver, setVer] = useState(0);
  const [coches, setCoches] = useState({}); const [q, setQ] = useState(''); const [surf, setSurf] = useState(!(f.surface && String(f.surface).trim())); const [codeM, setCodeM] = useState('');
  useEffect(() => { let ok = true; setLoc(null); if (insee) cartoCache('lire', `commune:${insee}`).then((v) => { if (ok) setLoc(v || false); }).catch(() => { if (ok) setLoc(false); }); return () => { ok = false; }; }, [insee, ver]);
  const p0 = id ? (db.parcelles || []).find((x) => x.id === id) : null; const liees = parcelleCadastreRefs(p0);
  const app = ((db.lists && db.lists.appellations) || []).find((a) => a && a.id === f.appellationId); const appNom = app ? ((app.ref && appRefDef(app.ref.id)) || {}).nom || app.label : '';
  const det = useMemo(() => (loc ? cadDetecter(loc, { texte: f.cadastre, appellation: appNom }) : null), [loc, f.cadastre, appNom]);
  const pris = (idu) => !!parcelleDuCadastre(db, idu, id) || liees.some((r) => r.idu === idu);
  const coche = (idu, defaut) => (coches[idu] !== undefined ? coches[idu] : defaut);
  // 0.58.0-alpha.1 : synchronisation complète — références saisies reliées d'office, effacées déliées (confirmation à l'enregistrement) ;
  // seules les parcelles de l'aire AOC restent à cocher
  const plan = useMemo(() => cadastreSynchroPlan(db, id, f.cadastre, loc || null), [db, id, f.cadastre, loc]);
  const choisis = useMemo(() => { if (!det) return []; const out = []; (det.parAire || []).forEach((p) => { if (!pris(p.idu) && coche(p.idu, false) && !plan.ajouter.includes(p) && !out.includes(p)) out.push(p); }); return out; }, [det, coches, db, plan]);
  useEffect(() => { onChoix(choisis, { millesime: loc && loc.millesime, surface: surf, loc: loc || null }); }, [choisis.map((x) => x.idu).join(), surf, loc]);
  if (lect) return null;
  const synchro = (<>{plan.retirer.length ? <p className="text-sm text-warn" data-parcelle-cad-retirer="">{`Effacée(s) du texte, à délier à l’enregistrement : ${plan.retirer.map((r) => cadRefTexte(r)).join(', ')}`}</p> : null}
    {plan.ajouter.length ? <p className="text-sm text-ok" data-parcelle-cad-ajouter="">{`À relier à l’enregistrement : ${plan.ajouter.map((x) => cadRefTexte(x)).join(', ')}`}</p> : null}
    {plan.ailleurs.length ? <p className="text-sm text-bad" data-parcelle-cad-ailleurs="">{plan.ailleurs.map((x) => `${cadRefTexte(x.f)} est déjà reliée à « ${x.nom} ».`).join(' ')}</p> : null}</>);
  if (!cru) return liees.length || plan.retirer.length ? <div className="card space-y-2 p-3" data-parcelle-cadastre=""><div className="lbl">🗺 Cadastre</div>{synchro}</div> : null;
  const retrouver = async () => {
    const dep = cadDepDeNom(cru.dep); if (!dep) { toast('Département du cru inconnu : saisissez le code INSEE de la commune.', 'bad'); return; }
    let c = await cartoCache('lire', `dep:${dep}`).catch(() => null); let L = c && c.communes;
    if (!L) { if (!(await confirm({ title: 'Retrouver la commune du cru ?', body: `Liste publique des communes du département ${dep} (Etalab) : seul le numéro du département est envoyé.`, ok: 'Télécharger la liste' }))) return; setOccupe(true); try { L = await cartoCommunesDep(dep); } catch (e) { toast(`Liste indisponible : ${e.message || e}`, 'bad'); return; } finally { setOccupe(false); } }
    const code = cadCommuneDuCru(cru, L); if (!code) { toast(`Commune « ${cru.nom} » introuvable dans le département ${dep} : saisissez son code INSEE.`, 'bad'); return; }
    act((d) => cruInseeSet(d, cru.id, code), `Commune du cru : ${code}.`);
  };
  const telecharger = async () => {
    if (!(await confirm({ title: 'Télécharger le cadastre de la commune ?', body: `Cadastre de ${cru.nom} (Etalab : seul le code de la commune est envoyé) et aires des AOC viticoles sur son emprise (IGN). Les données restent sur cet appareil.`, ok: 'Télécharger' }))) return;
    setOccupe(true); try { const v = await cartoCommuneTelecharger(insee, cru.nom); act((d) => cartoCommuneNoter(d, { code: v.code, nom: v.nom, millesime: v.millesime, aires: v.aires ? v.le : '' }), `Cadastre téléchargé (${fmt(v.parcelles.length)} parcelles).`); setVer((x) => x + 1); }
    catch (e) { toast(`Téléchargement impossible : ${e.message || e}`, 'bad'); } finally { setOccupe(false); }
  };
  const nq = q.trim().toUpperCase(); const aire = (det && det.parAire) || null; const aireV = aire ? aire.filter((p) => !nq || cadRefTexte(p).includes(nq)).slice(0, 60) : [];
  const ligne = (p, defaut) => { const k = pris(p.idu); return (<label key={p.idu} className={cx('chip', !k && coche(p.idu, defaut) && 'chip-ok')} data-cad-detecte={p.idu}><input type="checkbox" disabled={k} checked={k || coche(p.idu, defaut)} onChange={(e) => setCoches((c) => ({ ...c, [p.idu]: e.target.checked }))} /> <span translate="no">{cadRefTexte(p)}</span>{hasNum(p.contenance) ? <span className="text-xs">{` ${fmt(cadSurfaceAres(p), 2)} a`}</span> : null}{k ? <span className="text-xs">{' (déjà reliée)'}</span> : null}</label>); };
  return (<div className="card space-y-2 p-3" data-parcelle-cadastre="">
    <div className="lbl">🗺 Cadastre</div>
    {liees.length ? <div className="flex flex-wrap items-center gap-1 text-sm" data-parcelle-cad-liees=""><span>Parcelles cadastrales reliées :</span>{liees.map((r) => <span key={r.idu} className="chip" translate="no">{cadRefTexte(r)}{id ? <button type="button" className="linkish ml-1" onClick={() => suppr(`Délier ${cadRefTexte(r)} de « ${f.nom || ''} » ?`, (d) => parcelleCadastreRetirer(d, id, r.idu), 'Parcelle cadastrale retirée.', { ok: 'Délier', corps: 'La parcelle garde ses autres références ; son contour et sa référence cadastrale sont réécrits.', apres: () => { if (onTexte) onTexte(cadTexteFusion(f.cadastre, [r], liees.filter((y) => y.idu !== r.idu))); } })} aria-label={`Retirer ${cadRefTexte(r)}`}>✕</button> : null}</span>)}</div> : null}
    {!insee ? <div className="flex flex-wrap items-end gap-2" data-parcelle-cad-commune=""><span className="text-sm">{`Commune du cru « ${cru.nom} » non reliée au cadastre.`}</span><Btn size="sm" disabled={occupe} onClick={retrouver} data-parcelle-cad-retrouver="">{occupe ? 'Recherche…' : 'Retrouver la commune'}</Btn>
      <TI value={codeM} onChange={setCodeM} placeholder="ou code INSEE (ex. 51230)" aria-label="Code INSEE de la commune" style={{ maxWidth: 200 }} /><Btn size="sm" disabled={!cadInseeValide(codeM)} onClick={() => act((d) => cruInseeSet(d, cru.id, codeM.trim()), 'Commune du cru enregistrée.')}>OK</Btn></div>
      : loc === null ? <p className="help">Lecture du cadastre de cet appareil…</p>
      : !loc ? <div className="flex flex-wrap items-center gap-2" data-parcelle-cad-telecharger=""><span className="text-sm">{`Cadastre de ${cru.nom} (${insee}) absent de cet appareil.`}</span><Btn size="sm" kind="primary" disabled={occupe} onClick={telecharger} data-parcelle-cad-telecharger-ok="">{occupe ? 'Téléchargement…' : '⬇ Télécharger le cadastre de la commune'}</Btn></div>
      : <>
        <p className="help">{`Cadastre du ${fmtDate(loc.millesime)} (${fmt(loc.parcelles.length)} parcelles). « Référence cadastrale » et carte disent la même chose : une référence saisie (ex. AB 12, AB 13) est reliée à l’enregistrement, une référence effacée est déliée.`}</p>
        {det && det.refs.length ? <div><div className="text-xs text-ink2">Références saisies</div><div className="flex flex-wrap gap-1" data-parcelle-cad-refs="">{det.refs.filter((x) => x.f).map((x) => <span key={x.f.idu} className={cx('chip', !pris(x.f.idu) && 'chip-ok')} data-cad-detecte={x.f.idu} translate="no">{`${pris(x.f.idu) ? '✓' : '＋'} ${cadRefTexte(x.f)}`}{hasNum(x.f.contenance) ? <span className="text-xs">{` ${fmt(cadSurfaceAres(x.f), 2)} a`}</span> : null}</span>)}</div>{det.introuvables.length ? <p className="help text-bad" data-parcelle-cad-introuvables="">{`Introuvable(s) dans ce cadastre, gardée(s) dans le texte sans être reliée(s) : ${det.introuvables.join(', ')}`}</p> : null}</div> : null}
        {appNom ? (aire === null ? <p className="help">Aires des AOC non téléchargées pour cette commune.</p> : aire.length ? <div data-parcelle-cad-aire=""><div className="text-xs text-ink2">{`Dans l’aire AOC « ${appNom} » (indicatif, à vérifier) : ${fmt(aire.length)} parcelle(s)`}</div>
          <input className="inp my-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer par section ou numéro (ex. AB)" aria-label="Filtrer les parcelles de l’aire" style={{ maxWidth: 260 }} /><div className="flex flex-wrap gap-1">{aireV.map((p) => ligne(p, false))}</div></div> : <p className="help">{`Aucune parcelle de la commune dans l’aire AOC numérisée « ${appNom} » (la Champagne n’est pas couverte).`}</p>) : null}
        {choisis.length + plan.ajouter.length ? <div className="flex flex-wrap items-center gap-2 text-sm" data-parcelle-cad-choisis={choisis.length + plan.ajouter.length}><b>{`${choisis.length + plan.ajouter.length} parcelle(s) cadastrale(s) à relier à l’enregistrement · ${fmt(sum([...choisis, ...plan.ajouter], (x) => num(x.contenance) || 0) / 100, 2)} a`}</b><Check checked={surf} onChange={setSurf} label="Reprendre la surface (somme)" /></div> : null}
      </>}
    {synchro}
  </div>);
}

/* ---------- Paramètres › Carte & cadastre ---------- */
function CarteReglagesView() {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const reg = cartoReglage(db); const lect = useLectureSeule('params'); // 0.57.0-alpha.1 : droit d'écriture sur les paramètres (plus seulement les administrateurs)
  return (
    <div className="space-y-4" data-carte-reglages="">
      <Sec title="Fond de carte IGN">
        <p className="help">Par défaut, la carte s’affiche sur un fond neutre et n’appelle aucun service. Activé, le fond IGN (plan ou photographie aérienne) envoie à l’IGN la zone affichée à chaque déplacement de la carte. Il se choisit aussi directement sur la carte de Vignoble › Parcelles.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3"><Check checked={reg.fondIgn} disabled={lect} onChange={(v) => act((d) => cartoFondSet(d, v, uid), v ? 'Fond de carte IGN activé.' : 'Fond de carte IGN désactivé.')} label="Activer le fond de carte IGN pour toute l’équipe" />
          {reg.fondIgn ? <SI plain value={reg.fond} onChange={(v) => act((d) => cartoFondSet(d, true, uid, v), 'Fond de carte choisi.')} options={CARTO_FONDS.map((x) => ({ value: x.id, label: x.label }))} aria-label="Fond de carte" /> : null}</div>
        {reg.le ? <p className="help">{`Réglé le ${fmtDate(String(reg.le).slice(0, 10))}.`}</p> : null}
      </Sec>
      <Sec title="Communes de la carte">
        <Tbl rows={Object.keys(reg.communes).map((c) => ({ code: c, ...reg.communes[c] }))} empty="Aucune commune : ajoutez-en depuis Vignoble › Parcelles." cols={[
          { h: 'Commune', r: (c) => <span translate="no">{`${c.nom} (${c.code})`}</span> }, { h: 'Cadastre du', r: (c) => (c.millesime ? fmtDate(c.millesime) : '—') }, { h: 'Téléchargé le', r: (c) => (c.le ? fmtDate(String(c.le).slice(0, 10)) : '—') },
          { h: '', r: (c) => (lect ? null : <Btn size="sm" kind="ghost" onClick={() => suppr(`Retirer le cadastre de ${c.nom || c.code} ?`, (d) => cartoCommuneRetirer(d, c.code), 'Commune retirée.', { ok: 'Retirer', corps: 'Les données publiques de cette commune sont effacées de cet appareil ; les parcelles déjà reliées gardent leur contour. Elles se téléchargent de nouveau à la demande.', apres: () => { cartoCache('suppr', `commune:${c.code}`).catch(() => {}); } })} data-carte-retirer={c.code}>Retirer</Btn>) }]} />
      </Sec>
      <Sec title="Sources et licences"><ul className="space-y-1 text-sm" data-carte-licences="">{Object.values(CARTO_SOURCES).map((s) => <li key={s.label}><b>{s.label}</b>{` — ${s.licence}`}{s.note ? <span className="help">{` ${s.note}`}</span> : null}</li>)}</ul></Sec>
    </div>
  );
}
