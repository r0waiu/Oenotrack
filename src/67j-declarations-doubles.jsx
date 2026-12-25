/* ============ DEUX DÉCLARATIONS DE LA MÊME ANNÉE — ÉCRAN (0.199.0-alpha.1) ============
   Moteur : 16ym. Encadré au-dessus de la déclaration : les deux, avec leur appareil et leur date ; « Garder celle-ci » range l'autre. */
function DeclDoubleVue({ coll, d, onClose }) {
  const { db } = useApp(); if (coll === 'declarationsRecolte') return <DrDeclSheet d={d} onClose={onClose} />; if (coll === 'declarationsProduction') return <DpDeclSheet d={d} onClose={onClose} />;
  return <DaSheet def={daDef(d.quoi)} d={d} L={daLignes(db, d)} onClose={onClose} />;
}
function DeclDoubleLigne({ coll, d, lect, gardee, onVoir }) {
  const { db, act, uid } = useApp(); const qui = d.par ? utilisateurNom(db, d.par) || operateurNom(db, d.par) : ''; const heure = String(d.le || '').slice(0, 16);
  return (<div className="flex flex-wrap items-center gap-2 rounded-md border border-line p-2" data-decl-double={d.id} data-decl-double-gardee={gardee ? 'oui' : 'non'}>
    <span className="min-w-0 flex-1" style={{ flexBasis: 220 }}><b translate="no">{d.numero}</b>{' '}<Chip tone={d.statut === 'deposee' ? 'ok' : 'info'}>{d.statut === 'deposee' ? `Déposée le ${fmtDate(d.deposeLe)}` : 'Brouillon'}</Chip>
      <span className="block text-xs text-ink2"><span>Préparée sur :</span>{' '}{d.appareil ? <span translate="no" data-decl-double-appareil="">{d.appareil}</span> : <span>appareil non noté</span>}{heure ? <span className="num" translate="no">{` · ${syncQuand(d.le)}`}</span> : null}{qui ? <span translate="no">{` · ${qui}`}</span> : null}</span></span>
    <Btn size="sm" onClick={onVoir} data-decl-double-voir={d.id}>👁 Voir</Btn>
    {lect || gardee ? null : <Btn size="sm" kind="primary" onClick={() => act((x) => ddGarder(x, coll, d.id, uid), 'Déclaration gardée, l’autre est rangée.')} data-decl-double-garder={d.id}>Garder celle-ci</Btn>}
  </div>);
}
function DeclDoublesBloc({ coll, d, lect }) {
  const { db } = useApp(); const [vue, setVue] = useState(null); const G = ddGroupe(db, coll, d); const deux = G.actives.length > 1; if (!deux && !G.rangees.length) return null;
  const feuille = vue ? <DeclDoubleVue coll={coll} d={vue} onClose={() => setVue(null)} /> : null; const ligne = (x, gardee) => <DeclDoubleLigne key={x.id} coll={coll} d={x} lect={lect} gardee={gardee} onVoir={() => setVue(x)} />;
  return (<div data-decl-doubles={G.actives.length} data-decl-rangees={G.rangees.length}>
    {deux ? <Notice tone="warn" title="Deux déclarations pour la même année"><p className="mb-2">Deux appareils ont préparé chacun la leur. Gardez l’une : l’autre est rangée ici, jamais effacée. En attendant, la première ci-dessous est affichée.</p><div className="space-y-2">{G.actives.map((x) => ligne(x))}</div></Notice> : null}
    {G.rangees.length ? <details className="mt-2"><summary className="cursor-pointer text-sm font-semibold" data-decl-rangees-ouvrir="">{`Déclarations rangées (${G.rangees.length})`}</summary><div className="mt-2 space-y-2">{G.rangees.map((x) => ligne(x))}</div></details> : null}
    {feuille}</div>);
}
