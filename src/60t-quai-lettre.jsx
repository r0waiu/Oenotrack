/* ============ LETTRE DU QUAI DE PESÉE (0.203.0-alpha.1, audit L2-08) : réglage de cet appareil ============
   Moteur : 19e-quai-numeros.js. L'identifiant et la lettre de l'appareil restent dans ce navigateur (jamais dans la base ; chaque pesée
   garde le quai où elle a été saisie). Lettre vide = choisie d'office, la première libre. */
const QUAI_APPAREIL_CLE = 'oenotrack-quai-appareil';
function quaiAppareilLire() {
  let x = null; try { x = JSON.parse(window.localStorage.getItem(QUAI_APPAREIL_CLE) || 'null'); } catch (e) { x = null; }
  if (x && typeof x.ap === 'string' && x.ap) return x;
  let ap = ''; try { ap = Array.from(alea(5)).map((b) => b.toString(16).padStart(2, '0')).join(''); } catch (e) { ap = Date.now().toString(36); }
  x = { ap, lettre: '' }; try { window.localStorage.setItem(QUAI_APPAREIL_CLE, JSON.stringify(x)); } catch (e) { /* gardé pour la séance */ }
  return x;
}
function quaiAppareilLettreSet(lettre) {
  const x = { ...quaiAppareilLire(), lettre: quaiLettreNorm(lettre) }; try { window.localStorage.setItem(QUAI_APPAREIL_CLE, JSON.stringify(x)); } catch (e) { /* gardé pour la séance */ }
  return quaiAppareilPoser(x);
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') quaiAppareilPoser(quaiAppareilLire());

function QuaiLettreSec({ annee }) {
  const { db, act, toast } = useApp(); const droits = usePressoirDroits(); const [, setN] = useState(0); const Q = quaiAppareil() || { ap: '', lettre: '' };
  const l = quaiLettre(db, annee); const autres = quaisVus(db, annee).filter((x) => x.ap !== Q.ap); const prises = uniq(autres.map((x) => x.l)); const toujours = quaiToujours(db);
  const poser = (v) => { quaiAppareilLettreSet(v); setN((x) => x + 1); toast(v ? 'Lettre du quai enregistrée sur cet appareil.' : 'Lettre du quai : choisie d’office.'); };
  const options = [{ value: '', label: 'Choisie d’office', t: true }, ...QUAI_LETTRES.map((x) => ({ value: x, label: x }))];
  return (
    <Sec title="Numéros de pesée et de marc">
      <div className="card p-4" data-quai-lettre={l}>
        <p className="text-sm">Quand plusieurs appareils pèsent, chacun a sa lettre et sa suite de numéros : A-12, B-12. Deux quais sans réseau ne donnent plus le même numéro. Avec un seul appareil, les numéros restent sans lettre.</p>
        <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
          <Field label="Lettre de cet appareil" help="Réglage de cet appareil seulement."><SI value={Q.lettre} onChange={poser} options={options} disabled={!droits.ecrit} aria-label="Lettre de cet appareil" data-quai-lettre-choix="" /></Field>
          <Field label="Mettre la lettre" help="Deux quais sans réseau dès le premier jour ? Choisissez « Toujours »."><SI value={toujours ? 'toujours' : 'auto'} onChange={(v) => act((d) => pressoirParamsSet(d, { quais: v }), 'Réglage enregistré.')} disabled={!droits.params} options={[{ value: 'auto', label: 'Quand plusieurs appareils pèsent' }, { value: 'toujours', label: 'Toujours' }]} aria-label="Mettre la lettre" data-quai-lettre-quand="" /></Field>
        </div>
        <p className="mt-3 text-sm"><span>Cet appareil :</span> <b data-quai-lettre-ici="">{`quai ${l}`}</b> · <span>prochaine pesée :</span> <b className="num" data-quai-prochain="">{`n° ${regNumProchain(db, 'pesee', annee).texte}`}</b></p>
        {prises.length ? <p className="mt-1 text-sm" data-quai-autres={prises.join('')}><span>Autres appareils :</span> {prises.map((x, i) => <Fragment key={x}>{i ? ', ' : null}<span>{`quai ${x}`}</span></Fragment>)}</p> : null}
        {Q.lettre && prises.includes(Q.lettre) ? <div className="mt-2" data-quai-lettre-prise=""><Notice tone="warn" title="Lettre déjà utilisée par un autre appareil">Gardez-la seulement si cet appareil remplace l’autre. Sinon, choisissez une autre lettre.</Notice></div> : null}
        <p className="help mt-2">Un numéro déjà donné ne change jamais. Deux numéros identiques se corrigent dans Journal, avec « Nouveau n° ».</p>
      </div>
    </Sec>
  );
}
