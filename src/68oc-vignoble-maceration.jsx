/* ============ VENDANGE EN CUVE AVEC SES PEAUX, ORDRE DES OPÉRATIONS (0.204.0-alpha.1, audit L6c-06, L6c-08, L6c-22, L4-18) ============ */
// Vignoble › Types de vins : la question n'est posée que si la page « Encuvage & écoulage » n'est pas déjà affichée pour une autre raison
function VignobleMaceration() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const T = profilViticole(db).types; const on = profilMacerationChoisie(db);
  if (!on && (T.includes('rouge') || T.includes('rose') || champagneRoseActif(db) || profilDouxRouge(db, T))) return null;
  return (<div className="card grid gap-1 p-3" data-vignoble-maceration={on ? 'oui' : 'non'}>
    <Check checked={on} disabled={lect} onChange={(v) => act((d) => profilMacerationSet(d, v, uid), v ? 'Vendange en cuve : encuvage et écoulage proposés.' : 'Option « vendange en cuve » retirée.')} label="Je mets de la vendange en cuve avec ses peaux (vin orange, mutage sur grains)" />
    <p className="help">Affiche Pressoir › « Encuvage & écoulage » et propose la macération, l’écoulage et le pressurage des marcs.</p></div>);
}
// une phrase au plus sur l'ordre des opérations, et une information quand le vin d'un client est mélangé ; phase : aussi l'alerte de phase
// (formulaire propre de la mise, qui ne l'affichait pas)
function OrdreSaisieNotice({ Rd, type, catId, f, phase }) {
  const { db } = useApp(); const ph = opPhaseAlerte(db, Rd, catId, f); const al = ph ? null : ordreAlerte(db, Rd, catId, f); const pc = pcMelangeInfo(db, Rd, type, f);
  return (<>{phase && ph ? <div data-op-phase-alerte={ph.lots.join(' ')}><Notice tone="warn">{ph.msg}</Notice></div> : null}
    {al ? <div data-op-ordre-alerte={al.type}><Notice tone="warn">{al.msg}</Notice></div> : null}
    {pc ? <div data-pc-melange={pc.lotId}><Notice tone="info">{pc.msg}</Notice></div> : null}</>);
}
