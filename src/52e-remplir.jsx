/* ============ REMPLIR LES CUVES EN TOTALITÉ — BOUTONS (0.75.0-alpha.1) ============
   Moteur : 16jc-remplir-cuves.js. « ⤒ Remplir la cuve » / « ⤒ Remplir les n cuves » (bouton global : chaque cuve de la saisie
   est complétée jusqu'au plein) et « ⤒ Plein » à côté du volume de chaque cuve quand la saisie en a plusieurs ; transfert,
   soutirage, débourbage : « ⤒ Remplir la destination ». Le bouton ne fait que remplir les champs : tout reste modifiable. */
function remplirExplication(r) {
  if (!r) return '';
  if (r.raison === 'ok') return `Place libre : ${fmtL(r.place)} (capacité ${fmtL(r.cap)}, déjà ${fmtL(r2(r.contenu + r.autres))})`;
  if (r.raison === 'pleine') return 'Cette cuve est déjà pleine.';
  if (r.raison === 'sans_capacite' || r.raison === 'inconnu') return 'Capacité de cette cuve inconnue : renseignez-la dans la fiche du contenant.';
  if (r.raison === 'meme_contenant') return 'La destination est le contenant de la portion source.';
  if (r.raison === 'sans_source') return 'Choisissez d’abord la portion source.';
  if (r.raison === 'source_vide') return 'La portion source est vide à cette date.';
  return 'Choisissez d’abord la cuve.';
}
// bouton global : lignes = [{ cid, volL }] ; onRemplir(vols) reçoit les volumes (texte en litres) dans l'ordre des lignes
function RemplirTout({ db, Rd, lignes, onRemplir }) {
  const [msg, setMsg] = useState(null);
  const L = Array.isArray(lignes) ? lignes : [];
  const n = new Set(L.map((l) => l && l.cid).filter(Boolean)).size;
  if (!L.length) return null;
  const go = () => { const r = remplirToutes(db, Rd, L); onRemplir(r.vols, r); const m = remplirResumeParts(r); setMsg(m.length ? m : null); };
  return (
    <div className="flex flex-wrap items-center gap-2" data-remplir-tout="">
      <Btn size="sm" onClick={go} disabled={!n} data-remplir-tout-btn="">{n > 1 ? `⤒ Remplir les ${n} cuves` : '⤒ Remplir la cuve'}</Btn>
      {msg ? <span className="text-sm text-ink2" role="status" data-remplir-resultat="">{msg.map((t, k) => <React.Fragment key={k}>{k ? ' · ' : ''}<span>{t}</span></React.Fragment>)}</span> : <span className="help">{n ? 'Volume qui remplit chaque cuve, d’après ce qu’elle contient déjà ; modifiable ensuite.' : 'Choisissez d’abord la cuve.'}</span>}
    </div>
  );
}
// bouton d'une ligne : complète la cuve de la ligne i
function RemplirPlein({ db, Rd, lignes, i, onRemplir }) {
  const r = remplirLigne(db, Rd, lignes, i); const txt = remplirExplication(r);
  return <Btn size="sm" kind="ghost" disabled={r.raison !== 'ok'} onClick={() => onRemplir(r.volL, r)} title={txt} aria-label={r.nom ? `Remplir la cuve ${r.nom} jusqu’au plein` : 'Remplir la cuve jusqu’au plein'} data-remplir-plein={i}>⤒ Plein</Btn>;
}
// transfert, soutirage, débourbage : volume repris qui remplit la destination
function RemplirTransfertBtn({ db, Rd, f, upd }) {
  const [msg, setMsg] = useState('');
  const r = remplirTransfert(db, Rd, { portionId: f.portionId, destId: f.destId, pertesL: sum(f.pertes || [], (x) => num(x.volL)) });
  const go = () => {
    if (r.volL == null) { setMsg(remplirExplication(r)); return; }
    upd({ volL: r.volL });
    setMsg(r.limite === 'source' ? `Stock de la portion source insuffisant : ${fmtL(r.stock)} repris, la cuve ne sera pas pleine.` : `Volume repris pour remplir la destination : ${fmtL(num(r.volL))}.`);
  };
  return (
    <div className="flex flex-wrap items-center gap-2" data-remplir-transfert="">
      <Btn size="sm" onClick={go} disabled={!f.destId || !f.portionId} title={remplirExplication(r)} data-remplir-transfert-btn="">⤒ Remplir la destination</Btn>
      {msg ? <span className="text-sm text-ink2" role="status" data-remplir-resultat="">{msg}</span> : null}
    </div>
  );
}
