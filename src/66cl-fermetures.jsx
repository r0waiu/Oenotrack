/* ============ PÉRIODES DE FERMETURE DU PLAN DE NETTOYAGE (0.80.0-alpha.1, audit des fréquences, lot 4) ============
   Choix validé « report au 1er jour ouvert » : congés, inventaire… — l'échéance d'une fréquence calendaire qui tombe pendant une
   fermeture est reportée au premier jour ouvert (moteur : 16cg-exigences-hygiene.js). Réglage commun : settings.hygieneFermetures,
   droit de saisie dans l'Hygiène. */
function FermeturesSheet({ onClose }) {
  const { db, act, uid } = useApp(); const auj = todayISO();
  const [L, setL] = useState(() => hygFermetures(db).map((x) => ({ ...x })));
  const maj = (i, p) => setL(L.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const save = () => { const r = act((d) => hygFermeturesSet(d, L, uid), L.length ? `Périodes de fermeture enregistrées (${L.length}).` : 'Périodes de fermeture retirées.'); if (r && r.ok) onClose(); return r; };
  return (
    <FormSheet title="Périodes de fermeture" sub="Congés, inventaire… : une échéance du calendrier qui tombe pendant une fermeture est reportée au premier jour ouvert." onClose={onClose} onSave={save}>
      <div data-fermetures="">
        {L.length ? <div className="space-y-2">{L.map((x, i) => (
          <div key={x.id || i} className="card flex flex-wrap items-end gap-2 p-2" data-fermeture={i}>
            <Field label="Du" champ={`fermetures.${i}.du`}><DI value={x.du} onChange={(v) => maj(i, { du: v, au: x.au && x.au >= v ? x.au : v })} aria-label={`Début de la fermeture ${i + 1}`} data-fermeture-du={i} /></Field>
            <Field label="Au" champ={`fermetures.${i}.au`}><DI value={x.au} onChange={(v) => maj(i, { au: v })} aria-label={`Fin de la fermeture ${i + 1}`} data-fermeture-au={i} /></Field>
            <Field label="Libellé" champ={`fermetures.${i}.libelle`}><TI value={x.libelle || ''} onChange={(v) => maj(i, { libelle: v })} placeholder="ex. Congés d’été" maxLength={HYG_FERMETURE_LIB_MAX} aria-label={`Libellé de la fermeture ${i + 1}`} data-fermeture-libelle={i} /></Field>
            {x.au && x.au < auj ? <Chip>passée</Chip> : x.du && x.du <= auj ? <Chip tone="warn">en cours</Chip> : null}
            <Btn size="sm" kind="danger" onClick={() => setL(L.filter((_, k) => k !== i))} aria-label={`Retirer la fermeture ${i + 1}`} data-fermeture-retirer={i}>✕</Btn>
          </div>))}</div> : <p className="help" data-fermetures-aucune="">Aucune période de fermeture : les échéances restent à leur date.</p>}
        {L.length < HYG_FERMETURES_MAX ? <Btn className="mt-2" onClick={() => setL([...L, { du: auj, au: addDays(auj, 6), libelle: '' }])} data-fermeture-ajouter="">＋ Période</Btn> : null}
        <p className="help mt-2">Seules les fréquences du calendrier (quotidien, hebdomadaire, tous les … jours, mois…) sont reportées ; les passages liés à l’activité (vidange, remplissage, opérations, changements critiques) restent dus.</p>
      </div>
    </FormSheet>
  );
}
