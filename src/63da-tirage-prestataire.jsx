/* ============ TIRAGE PAR UN PRESTATAIRE, LIQUEUR ET LEVAIN NON DÉTAILLÉS : FORMULAIRE (0.200.0-alpha.1) ============
   TiragePrestaChamps (prestataire choisi ou ajouté sur place, volume de liqueur facultatif), TiragePrestaTexte (phrase affichée partout),
   TiragePlus (fournitures et autres intrants repliés pour ce mode). Moteur : 16wh-tirage-prestataire.js. */
const TIRAGE_VRTP_NON_CALCULE = 'VRTP non calculé (liqueur non saisie)';
function TiragePrestaTexte({ op }) {
  const { db } = useApp(); if (!tirageParPrestataire(op)) return null;
  return <span data-tirage-presta-texte="">{`Liqueur et levain : fournis par ${tiragePrestaNom(db, op)}, non détaillés`}</span>;
}
function TiragePrestaChamps({ db, f, upd, lecture }) {
  const act = useActFiche(); const [nom, setNom] = useState(''); const P = prestatairesTirage(db); const [neuf, setNeuf] = useState(() => !P.length && !f.prestataireId);
  const cur = (db.fournisseurs || []).find((x) => x && x.id === f.prestataireId); const L = cur && !P.some((x) => x.id === cur.id) ? [cur, ...P] : P;
  const ajouter = () => { let id = ''; const r = act((d) => { const x = prestataireTirageCreer(d, nom); if (x.ok) id = x.id; return x; }, 'Prestataire enregistré.'); if (r && r.ok) { upd({ prestataireId: id }); setNom(''); setNeuf(false); } };
  return (<div className="rounded-md border border-line p-3 grid gap-3" data-tirage-presta="">
    <G><Field label="Prestataire de tirage" champ="prestataireId">{L.length && !neuf ? <SI plain value={f.prestataireId || ''} onChange={(v) => upd({ prestataireId: v })} options={L.map((x) => ({ value: x.id, label: x.nom, donnee: true }))} placeholder="Prestataire…" aria-label="Prestataire de tirage" /> : <div className="flex flex-wrap items-end gap-2" data-champ="prestataireNom"><TI value={nom} onChange={setNom} placeholder="Nom du prestataire" aria-label="Nom du prestataire" maxLength={120} /><Btn size="sm" kind="primary" onClick={ajouter} data-tirage-presta-ajouter="">＋ Ajouter</Btn></div>}
      {lecture ? null : neuf ? (L.length ? <button type="button" className="linkish text-sm" onClick={() => setNeuf(false)}>Choisir dans la liste</button> : null) : <button type="button" className="linkish text-sm" onClick={() => setNeuf(true)} data-tirage-presta-nouveau="">＋ Autre prestataire</button>}</Field>
      <Field label="Liqueur et levain ajoutés (hL)" champ="prestaLiqueurL" help="Facultatif : volume total dit par le prestataire. Il sert au VRTP et à la déclaration de fin de tirage."><VI value={f.prestaLiqueurL || ''} onChange={(v) => upd({ prestaLiqueurL: v })} aria-label="Liqueur et levain ajoutés par le prestataire" /></Field></G>
    <p className="help">La liqueur et le levain ne sont pas détaillés : la traçabilité cite le prestataire. Demandez-lui sa fiche de tirage et joignez-la au lot.</p>
  </div>);
}
function TiragePlus({ replie, compte, children }) {
  const [ouvert, setOuvert] = useState(compte > 0); if (!replie) return <>{children}</>;
  return <details className="rounded-md border border-line p-3" open={ouvert || undefined} onToggle={(e) => setOuvert(e.currentTarget.open)} data-tirage-plus=""><summary className="cursor-pointer text-sm">Fournitures et autres intrants (facultatif)</summary><div className="mt-3 space-y-3">{children}</div></details>;
}
