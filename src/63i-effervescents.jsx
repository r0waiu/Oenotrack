/* ============ EFFERVESCENTS : DURÉES SUR LIES, MISE EN MARCHÉ, MENTION DE DOSAGE (0.54.0-alpha.2 ; 0.58.0-alpha.2 : millésimé, date de tirage) ============
   Encadré du dégorgement (temps sur lies et délai de mise en marché des cahiers des charges, alerte seulement) et bloc de la fiche du
   lot fini. Moteur : 16we-effervescents.js. */
// 0.58.0-alpha.2 : case « millésimé » explicite (cuvée prévue, tirage, dégorgement) ; contrôle de la date de tirage ; mise en marché
// « dès le … » (alerte seulement si une mise en carton du lot fini la précède)
function MillesimeRevendiqueCase({ value, onChange }) {
  return (<div data-millesime-revendique=""><Check checked={!!value} onChange={onChange} label="Cuvée millésimée (millésime revendiqué)" />
    <div className="help">Non cochée : non millésimé. La mise en marché d’un Champagne millésimé n’est possible que 36 mois après le tirage (15 mois sinon).</div></div>);
}
function EffTirageNotice({ lotIds, date, mode }) {
  const { db, R } = useApp(); const k = (lotIds || []).filter(Boolean).join('|');
  const c = useMemo(() => (k && isoOK(date) ? effTirageControle(db, R, k.split('|'), date, mode) : null), [db, R, k, date, mode]);
  if (!c || !c.limite) return null;
  return c.alertes.length ? <div data-eff-tirage="alerte"><Notice tone="warn" title="Cahier des charges">{c.alertes.map((a, i) => <div key={i}>{a.msg}</div>)}<div className="help mt-1">Alerte seulement : le tirage peut être enregistré.</div></Notice></div>
    : <p className="help" data-eff-tirage="ok">{`Tirage possible à partir du ${fmtDate(c.limite)} (cahier des charges, récolte ${c.recolte}).`}</p>;
}
function EffTirageLotNotice({ lotId }) {
  const { db, R } = useApp(); const c = useMemo(() => effTirageControleLot(db, R, lotId), [db, R, lotId]);
  return c && c.alertes.length ? <div className="mb-5" data-eff-tirage-lot=""><Notice tone="warn" title="Date du tirage">{c.alertes.map((a, i) => <div key={i}>{a.msg}</div>)}</Notice></div> : null;
}
function EffDegorgementNotice({ lotId, date, dosageGL, millesimeRevendique }) {
  const { db, R } = useApp(); const c = useMemo(() => (lotId && isoOK(date) ? effDegorgementControle(db, R, lotId, date, { millesimeRevendique }) : null), [db, R, lotId, date, millesimeRevendique]);
  const dm = effDosageMention(dosageGL); if (!c || (!c.appellations.length && !dm)) return null;
  return (
    <div data-eff-degorgement="">
      {c.alertes.length ? <Notice tone="warn" title="Cahier des charges">{c.alertes.map((a, i) => <div key={i}>{a.msg}</div>)}<div className="help mt-1">Alerte seulement : le dégorgement peut être enregistré.</div></Notice>
        : c.appellations.some((a) => a.surLiesMois !== null) && c.mois !== null ? <p className="help" data-eff-lies-ok="">{`${fmt(c.mois)} mois sur lies depuis le tirage : durée minimale respectée.`}</p> : null}
      {c.marcheDes ? <p className="help" data-eff-marche="">{`Mise en marché possible à partir du ${fmtDate(c.marcheDes)} (cahier des charges, ${c.millesime ? 'millésimé' : 'non millésimé'}).`}</p> : null}
      {c.appellations.some((a) => a.deduite) ? <p className="help" data-eff-deduite="">{`Appellation déduite de la liste de l’exploitation (aucune sur les parcelles) : ${c.appellations.filter((a) => a.deduite).map((a) => a.label).join(', ')}.`}</p> : null}
      {dm ? <p className="help" data-eff-dosage="">{`Mention de dosage proposée : ${dm.label} (à vérifier).`}</p> : null}
    </div>
  );
}
function EffFiniBloc({ fini }) {
  const { db, R } = useApp(); const c = useMemo(() => (fini && fini.sourceLotId ? effDegorgementControle(db, R, fini.sourceLotId, fini.date, { fini }) : null), [db, R, fini]);
  const lies = c ? c.alertes.filter((a) => a.type === 'lies') : []; const marche = c ? c.alertes.filter((a) => a.type === 'marche') : [];
  const dm = effDosageMention(fini && fini.dosageGL); if (!c || (!c.appellations.length && !dm)) return null;
  return (
    <dl className="kv mb-5" data-eff-fini="">
      {c.appellations.length ? <><dt>Appellation</dt><dd translate="no">{c.appellations.map((a) => a.label).join(', ')}</dd></> : null}
      {c.tirage ? <><dt>Sur lies</dt><dd>{`${fmt(c.mois)} mois (tirage du ${fmtDate(c.tirage)})`}{lies.length ? <Chip tone="warn">sous le minimum</Chip> : null}</dd></> : null}
      <dt>Millésime</dt><dd>{c.millesime ? 'millésimé' : 'non millésimé'}</dd>
      {c.marcheDes ? <><dt>Mise en marché</dt><dd data-eff-fini-marche="">{`à partir du ${fmtDate(c.marcheDes)}`}{marche.length ? <Chip tone="warn" title={marche.map((a) => a.msg).join('\n')}>mise en carton plus tôt</Chip> : null}</dd></> : null}
      {dm ? <><dt>Mention de dosage</dt><dd>{dm.label}</dd></> : null}
    </dl>
  );
}
