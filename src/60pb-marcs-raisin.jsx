/* ============ MARCS DE RAISIN : SAISIE AU PRESSURAGE (0.199.0-alpha.1) ============
   Moteur : 16jzt-marcs-raisin.js. Bloc replié du carnet de pressoir (60b) et du pressurage des marcs d'un rouge (60f). */
function MarcsRaisinChamps({ f, setF, lecture, estimation }) {
  const { db } = useApp(); const m = f.marcsRaisin || {}; const set = (p) => setF((x) => ({ ...x, marcsRaisin: { ...(x.marcsRaisin || {}), ...p } })); const O = useMemo(() => distDestinataires(db), [db]); const rempli = !!(m.kg || m.dest);
  return (<details className="cp-replies" open={rempli || undefined} data-marcs-raisin={rempli ? 'oui' : 'non'}><summary>Marcs de raisin sortis (facultatif)</summary><div className="mt-2 grid gap-2">
    <G><Field label="Marcs sortis (kg)" champ="marcsRaisin.kg" help={estimation ? `Estimation : ${fmt(estimation)} kg (kilos chargés moins le poids des moûts, à vérifier). Sans pesée, c’est elle qui est reprise au registre, dite « estimation ».` : 'Poids pesé ou indiqué par le destinataire.'}><NI value={m.kg === undefined ? '' : m.kg} unite="kg" onChange={(v) => set({ kg: v })} disabled={lecture} aria-label="Marcs sortis (kg)" data-marcs-kg="" /></Field>
      <Field label="Destination" champ="marcsRaisin.dest"><SI plain value={m.dest || ''} onChange={(v) => set({ dest: v })} options={[{ value: '', label: 'Non précisée' }, ...MARCS_DESTS.map(([value, label]) => ({ value, label }))]} disabled={lecture} aria-label="Destination des marcs" data-marcs-dest="" /></Field></G>
    {m.dest ? <G n={3}><Field label="Destinataire"><ComboLibre value={m.destinataire || ''} onChange={(v) => set({ destinataire: v })} options={O} disabled={lecture} placeholder="Partenaire ou nom" aria-label="Destinataire des marcs" /></Field>
      <Field label="Document"><SI plain value={m.document || ''} onChange={(v) => set({ document: v })} options={[{ value: '', label: '—' }, ...DIST_DOCUMENTS.map((x) => ({ value: x, label: x }))]} disabled={lecture} aria-label="Document des marcs" /></Field>
      <Field label="N° du document"><TI value={m.ref || ''} onChange={(v) => set({ ref: v })} disabled={lecture} aria-label="N° du document des marcs" /></Field></G> : null}
  </div></details>);
}
