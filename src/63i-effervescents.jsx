/* ============ EFFERVESCENTS : DURÉES SUR LIES, MISE EN MARCHÉ, MENTION DE DOSAGE (0.54.0-alpha.2) ============
   Encadré du dégorgement (temps sur lies et délai de mise en marché des cahiers des charges, alerte seulement) et bloc de la fiche du
   lot fini. Moteur : 16we-effervescents.js. */
function EffDegorgementNotice({ lotId, date, dosageGL }) {
  const { db, R } = useApp(); const c = useMemo(() => (lotId && isoOK(date) ? effDegorgementControle(db, R, lotId, date) : null), [db, R, lotId, date]);
  const dm = effDosageMention(dosageGL); if (!c || (!c.appellations.length && !dm)) return null;
  return (
    <div data-eff-degorgement="">
      {c.alertes.length ? <Notice tone="warn" title="Cahier des charges">{c.alertes.map((a, i) => <div key={i}>{a.msg}</div>)}<div className="help mt-1">Alerte seulement : le dégorgement peut être enregistré.</div></Notice>
        : c.appellations.some((a) => a.surLiesMois !== null) && c.mois !== null ? <p className="help" data-eff-lies-ok="">{`${fmt(c.mois)} mois sur lies depuis le tirage : durée minimale respectée.`}</p> : null}
      {c.marcheDes ? <p className="help" data-eff-marche="">{`Mise en marché possible à partir du ${fmtDate(c.marcheDes)} (cahier des charges).`}</p> : null}
      {dm ? <p className="help" data-eff-dosage="">{`Mention de dosage proposée : ${dm.label} (à vérifier).`}</p> : null}
    </div>
  );
}
function EffFiniBloc({ fini }) {
  const { db, R } = useApp(); const c = useMemo(() => (fini && fini.sourceLotId ? effDegorgementControle(db, R, fini.sourceLotId, fini.date) : null), [db, R, fini]);
  const dm = effDosageMention(fini && fini.dosageGL); if (!c || (!c.appellations.length && !dm)) return null;
  return (
    <dl className="kv mb-5" data-eff-fini="">
      {c.appellations.length ? <><dt>Appellation</dt><dd translate="no">{c.appellations.map((a) => a.label).join(', ')}</dd></> : null}
      {c.tirage ? <><dt>Sur lies</dt><dd>{`${fmt(c.mois)} mois (tirage du ${fmtDate(c.tirage)})`}{c.alertes.length ? <Chip tone="warn">sous le minimum</Chip> : null}</dd></> : null}
      {c.marcheDes ? <><dt>Mise en marché</dt><dd>{`à partir du ${fmtDate(c.marcheDes)}`}</dd></> : null}
      {dm ? <><dt>Mention de dosage</dt><dd>{dm.label}</dd></> : null}
    </dl>
  );
}
