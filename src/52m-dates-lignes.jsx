/* ============ DATE ET HEURE PROPRES À CHAQUE LIGNE D'UNE SAISIE, SITUATION DES REGISTRES (0.173.0-alpha.1) ============
   – useRdDates : état rejoué à la date de chaque ligne (les opérations de la saisie corrigée exclues, comme useRd) ;
   – useLignesDatees, DatesLignesChoix, DateLigneCellules : colonnes « Date » et « Heure » des tableaux « Autres mouvements » et « Autres
     contenants », affichées à la demande ou dès qu'une ligne a sa propre date ;
   – SituationChoix : « Situation au » des registres. Moteur : 16jzb-dates-lignes.js. */

// date → état rejoué à la fin de ce jour, sans les opérations exclues ; même date que la première ligne : son propre état
function useRdDates(db, date, Rd, exclus) {
  const cle = (Array.isArray(exclus) ? exclus : [exclus]).filter(Boolean).join('|');
  const base = useMemo(() => { const ids = cle ? cle.split('|') : []; return ids.length ? { ...db, ops: db.ops.filter((o) => !ids.includes(o.id)) } : db; }, [db, cle]);
  return useMemo(() => (d) => (!isoOK(d) || d === date ? Rd : getR(base, d)), [base, date, Rd]);
}
// colonnes affichées : choix de la personne, ou dès qu'une ligne a une date ou une heure propre
function useLignesDatees(f, lignes, deLigne) {
  const [ouvert, setOuvert] = useState(false); const propres = (lignes || []).some((x) => ligneADate(f, deLigne ? deLigne(x) : x));
  return { actif: ouvert || propres || (!!(f || {}).heure && (lignes || []).length > 0), propres, setOuvert };
}
// case qui montre les colonnes ; heure de la première ligne ; décochée : toutes les lignes reprennent la date de la première
function DatesLignesChoix({ T, f, setF, lecture, premier, onEffacer }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" data-lignes-dates={T.actif ? '1' : '0'}>
      <span data-lignes-dates-case=""><Check checked={T.actif} disabled={lecture} onChange={(v) => { T.setOuvert(v); if (!v) { onEffacer(); setF((x) => ({ ...x, heure: '' })); } }} label="Date et heure propres à chaque ligne" /></span>
      {T.actif ? <label className="flex items-center gap-2" data-champ="heure"><span className="text-ink2">{premier}</span>
        <input className="inp num" type="time" style={{ width: 130 }} value={f.heure || ''} disabled={lecture} onChange={(e) => setF((x) => ({ ...x, heure: e.target.value }))} aria-label={premier} data-ligne-heure0="" /></label> : null}
    </div>
  );
}
// deux cellules du tableau ; x = { date, heure } propres à la ligne ; onChange({ date?, heure? }) ('' = comme la première ligne)
function DateLigneCellules({ f, x, onChange, lecture, nom, i, absent }) {
  const d = ligneDate(f, x); const autre = d !== f.date;
  return (<>
    <td style={{ minWidth: 138 }}><span className="tc-l">Date</span><DI value={d} disabled={lecture} onChange={(v) => onChange({ date: v === f.date ? '' : v })} aria-label={`Date — ${nom}`} data-ligne-date={i} data-ligne-date-propre={autre ? '1' : '0'} />
      {absent ? <div className="mt-1" data-ligne-absent={i}><Chip tone="warn">pas de vin à cette date</Chip></div> : null}</td>
    <td style={{ minWidth: 98 }}><span className="tc-l">Heure</span><input className="inp num" type="time" value={(x && x.heure) || ''} disabled={lecture} onChange={(e) => onChange({ heure: e.target.value })} aria-label={`Heure — ${nom}`} data-ligne-heure={i} /></td>
  </>);
}
// registres : date à laquelle tout est calculé (aujourd'hui : situation actuelle)
function SituationChoix({ date, onChange, label = 'Situation au', max }) {
  const auj = todayISO(); const passee = situationPassee(date, auj);
  return (
    <Field label={label} className="min-w-44"><span className="flex items-center gap-2" data-registres-situation={passee ? date : ''}><DI value={date} max={max || undefined} onChange={(v) => onChange(isoValide(v) ? v : auj)} aria-label={label} />
      {passee ? <Btn size="sm" kind="ghost" onClick={() => onChange(auj)} title="Revenir à la situation d’aujourd’hui" data-registres-aujourdhui="">↺ Aujourd’hui</Btn> : null}</span></Field>
  );
}
// 0.196.0-alpha.1 : heure d'une opération saisie seule (facultative : l'opération prend sa place dans la journée)
function OpHeureChamp({ f, upd, lecture }) {
  const [ouvert, setOuvert] = useState(!!f.heure);
  if (!ouvert && !f.heure) return lecture ? null : <div data-op-heure="fermee"><button type="button" className="linkish" onClick={() => setOuvert(true)} title="Place l’opération dans la journée quand plusieurs opérations se suivent le même jour." data-op-heure-ouvrir="">＋ Heure de l’opération</button></div>;
  return (<label className="flex flex-wrap items-center gap-2 text-sm" data-champ="heure" data-op-heure="ouverte"><span className="text-ink2">Heure de l’opération</span>
    <input className="inp num" type="time" style={{ width: 130 }} value={f.heure || ''} disabled={lecture} onChange={(e) => upd({ heure: e.target.value })} aria-label="Heure de l’opération" data-op-heure-champ="" />
    {f.heure && !lecture ? <Btn size="sm" kind="ghost" onClick={() => { upd({ heure: '' }); setOuvert(false); }} aria-label="Retirer l’heure">✕</Btn> : null}</label>);
}
