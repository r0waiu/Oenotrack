/* ============ EXPORT / IMPORT DU CATALOGUE DES OPÉRATIONS : INTERFACE (0.118.0-alpha.1, audit des opérations OP56) ============
   Boutons du catalogue « ⬇ Exporter le catalogue » et « ⬆ Importer un catalogue… », revue à cocher avant l'import (tout ou rien).
   Moteur : 16jp-catalogue-echange.js. */
const CAT_ECH_ACTIONS = { ajout: ['ajoutée', 'ok'], remplacement: ['remplacée', 'warn'], identique: ['identique', undefined], refus: ['refusée', 'bad'], masque: ['à masquer', 'warn'] };
const CAT_ECH_ACTIFS = ['ajout', 'remplacement', 'masque'];
function CatalogueEchangeBoutons() {
  const { db, act, toast } = useApp(); const lect = useLectureSeule('params'); const verifier = useGarde(); const ref = useRef(null); const [revue, setRevue] = useState(null);
  const exporter = async () => { const nom = `catalogue-operations-${todayISO()}.json`; const r = await saveFile(nom, new Blob([JSON.stringify(catalogueExporter(db), null, 2)], { type: 'application/json' }), 'application/json'); if (r && r.ok) toast(`Catalogue exporté : ${nom}.`); };
  const onFile = async (e) => { const f0 = e.target.files && e.target.files[0]; e.target.value = ''; if (!f0) return; const [f] = await verifier([f0], 'codification'); if (!f) return;
    let t = ''; try { t = await lectureFichier(f); } catch (er) { toast('Ce fichier n’est pas un catalogue d’opérations d’Œnotrack.', 'bad'); return; }
    const r = catalogueLire(t); if (!r.ok) { toast(r.msg, 'bad'); return; } setRevue({ data: r.data, nom: f.name }); };
  return (<>
    <Btn onClick={exporter} data-cat-exporter="">⬇ Exporter le catalogue</Btn>
    {lect ? null : <><Btn onClick={() => ref.current && ref.current.click()} data-cat-importer="">⬆ Importer un catalogue…</Btn><input ref={ref} type="file" accept=".json,application/json" className="hidden" onChange={onFile} aria-label="Fichier du catalogue à importer" data-cat-fichier="" /></>}
    {revue ? <OpsCatalogueImportSheet data={revue.data} nom={revue.nom} onClose={() => setRevue(null)} /> : null}
  </>);
}
function OpsCatalogueImportSheet({ data, nom, onClose }) {
  const { db, act, toast } = useApp(); const L = useMemo(() => catalogueAnalyser(db, data), [db, data]);
  const [coches, setCoches] = useState(() => new Set(L.filter((l) => l.coche).map((l) => l.cle)));
  const basc = (cle) => setCoches((x) => { const y = new Set(x); if (y.has(cle)) y.delete(cle); else y.add(cle); return y; });
  const n = L.filter((l) => coches.has(l.cle) && CAT_ECH_ACTIFS.includes(l.action)).length;
  const importer = () => { const r = act((d) => catalogueImporter(d, data, [...coches]), null); if (r && r.ok) { toast(`Catalogue importé : ${r.ajoutees} opération(s) ajoutée(s), ${r.remplacees} remplacée(s), ${r.formulaires} formulaire(s).${r.fiches ? ` Modèles de fiches : ${r.fiches}.` : ''}${r.masquees ? ` Opérations masquées : ${r.masquees}.` : ''}`); onClose(); } return r; };
  const ligne = (l) => { const [t, tone] = CAT_ECH_ACTIONS[l.action] || [l.action]; const actif = CAT_ECH_ACTIFS.includes(l.action);
    return (<div key={l.cle} className="flex flex-wrap items-center gap-2 py-1" data-cat-ligne={l.cle} data-cat-action={l.action}>
      <Check checked={actif && coches.has(l.cle)} disabled={!actif} onChange={() => basc(l.cle)} label={<span translate="no">{l.label}</span>} />
      <Chip tone={tone}>{t}</Chip>{l.origine ? <Chip>opération d’origine</Chip> : null}{l.motif ? <span className="text-sm text-ink2">{l.motif}</span> : null}
    </div>); };
  const ops = L.filter((l) => l.kind === 'op'); const forms = L.filter((l) => l.kind === 'form'); const fiches = L.filter((l) => l.kind === 'fiche'); const masques = L.filter((l) => l.kind === 'masque');
  return (<FormSheet wide title="Importer un catalogue d’opérations" sub={`Fichier « ${nom} » : cochez ce qui doit être ajouté ou remplacé. Rien n’est changé avant « Importer ».`} onClose={onClose} onSave={importer} saveLabel={`Importer (${n})`} disabled={!n}>
    <div data-cat-revue={L.length}>
      {data.partiel ? null : <Group label="Opérations">{ops.length ? ops.map(ligne) : <p className="text-sm text-ink2">Aucune opération dans ce fichier.</p>}</Group>}
      <Group label="Formulaires personnalisés">{forms.length ? forms.map(ligne) : <p className="text-sm text-ink2">Aucun formulaire dans ce fichier.</p>}</Group>
      {fiches.length ? <Group label="Modèles de fiches personnalisés">{fiches.map(ligne)}</Group> : null}
      {masques.length ? <Group label="Vos opérations absentes de ce fichier" help="Cochez celles à masquer : elles ne sont plus proposées, l’historique reste et elles se réaffichent dans le catalogue. Rien n’est supprimé.">{masques.map(ligne)}</Group> : null}
      <p className="help">Équipements : seuls les types passent ; les équipements choisis un par un sont rattachés à ceux du même nom dans cette base.</p>
    </div>
  </FormSheet>);
}
