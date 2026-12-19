/* ============ ANALYSES D'UN LOT OU D'UN CONTENANT : BULLETIN OUVERT AU CLIC (0.141.0-alpha.1) ============
   Demande de l'exploitation : sur la fiche d'un lot ou d'un contenant, une analyse reliée à un bulletin du laboratoire ouvre ce bulletin
   d'un clic (ligne ou bouton « 📄 Bulletin »). Le bulletin est retrouvé comme dans Analyses (index de 16fe) ; rien n'est écrit. */
function AnalysesBulletinTbl({ rows, cols, empty }) {
  const { db } = useApp(); const [vueDoc, setVueDoc] = useState(null);
  const bulletinDe = useMemo(() => analysesBulletinsIndex(db), [db.docs]);
  const avec = rows.some((a) => bulletinDe(a));
  const colB = { h: avec ? 'Bulletin' : '', r: (a) => { const b = bulletinDe(a); return b ? <button type="button" className="chip" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setVueDoc(b); }} title={`Bulletin d’analyses : ${docNom(b)}`} data-analyse-bulletin={a.id}>📄 Bulletin</button> : null; } };
  return (
    <>
      <Tbl rows={rows} empty={empty} cols={avec ? [...cols, colB] : cols} onRow={avec ? (a) => { const b = bulletinDe(a); if (b) setVueDoc(b); } : undefined}
        rowProps={(a) => (bulletinDe(a) ? { title: 'Ouvrir le bulletin d’analyses', 'data-analyse-ligne-bulletin': a.id } : {})} />
      {vueDoc ? <DocViewer doc={vueDoc} onClose={() => setVueDoc(null)} /> : null}
    </>
  );
}
