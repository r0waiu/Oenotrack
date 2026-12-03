/* ============ COMPLANTATION — INTERFACE (0.71.0-alpha.1) ============
   Parcelle : cépage principal + case « Complantation » qui fait choisir les autres cépages (aucun nombre de pieds demandé).
   Pesée : la parcelle complantée propose « Complantation (…) » comme cépage (tous ses cépages vendangés ensemble) ; un seul cépage reste
   possible (vendange séparée). Composition : part complantée signalée. Moteur : 16ok-complantation.js. */
function ParcelleCepagesChamp({ f, set }) {
  const { db } = useApp(); const L = (db.lists.cepages || []).filter((c) => c && c.id && (!c.masque || (f.cepages || []).includes(c.id) || c.id === f.cepageId));
  const choisis = f.cepages || []; const bascule = (id, on) => set('cepages', on ? uniq([...choisis, id]) : choisis.filter((x) => x !== id));
  const activer = (on) => { set('cpl', on); if (on && !choisis.length && f.cepageId) set('cepages', [f.cepageId]); };
  return (
    <div className="col-span-full" data-parcelle-cepages="">
      <Check checked={!!f.cpl} onChange={activer} label="Complantation : plusieurs cépages dans cette parcelle" />
      {f.cpl ? <div className="mt-1.5" data-parcelle-complantation="">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Cépages de la complantation">{L.map((c) => { const on = c.id === f.cepageId || choisis.includes(c.id); return (
          <button key={c.id} type="button" className={cx('chip', on && 'chip-ok')} aria-pressed={on} disabled={c.id === f.cepageId} onClick={() => bascule(c.id, !on)} data-cpl-cepage={c.id} translate="no">{c.label}</button>); })}</div>
        <div className="mt-1 text-xs text-ink2">Le cépage principal est toujours compris. Une pesée de cette parcelle pourra être faite « en complantation » : ses kilos seront comptés à parts égales entre ces cépages (proportions non connues), et la traçabilité suivra chacun d’eux.</div>
      </div> : null}
    </div>
  );
}
// état du formulaire de parcelle → données de parcelleSave
const parcelleCepagesDraft = (s0) => ({ cpl: parcelleComplantee(s0), cepages: parcelleComplantee(s0) ? parcelleCepages(s0) : [] });
const parcelleCepagesSpec = (f) => ({ ...f, cepages: f.cpl ? uniq([f.cepageId, ...(f.cepages || [])].filter(Boolean)) : [] });

// cépage d'une pesée : options du cépage + « Complantation (…) » quand la parcelle est complantée (ou la pesée l'était déjà)
function CepagePeseeSelect({ f, upd, options, parcelle, ...p }) {
  const { db } = useApp(); const cur = Array.isArray(f.complantation) && f.complantation.length >= 2 ? f.complantation : [];
  const Lp = parcelle && parcelleComplantee(parcelle) ? parcelleCepages(parcelle) : []; const L = cur.length ? cur : Lp;
  const opt = L.length >= 2 ? [{ value: COMPLANTATION_CHOIX, label: complantationTexte(db, L) }] : [];
  return (<>
    <SI value={cur.length ? COMPLANTATION_CHOIX : f.cepageId} onChange={(v) => (v === COMPLANTATION_CHOIX ? upd({ cepageId: L[0], complantation: L }) : upd({ cepageId: v, complantation: [] }))} options={[...opt, ...options]} data-pesee-cepage="" {...p} />
    {cur.length ? <div className="mt-1 text-xs text-ink2" data-pesee-complantation="">Vendange en complantation : kilos comptés à parts égales entre les cépages (proportions non connues).</div> : null}
  </>);
}
// parcelle choisie dans une pesée → cépage (ou complantation) de la parcelle
const peseeParcellePatch = (pc) => (!pc ? {} : parcelleComplantee(pc) ? { cepageId: parcelleCepages(pc)[0], complantation: parcelleCepages(pc) } : pc.cepageId ? { cepageId: pc.cepageId, complantation: [] } : {});

// composition : part d'un lot issue de vignes complantées
function CompComplantation({ comp }) {
  const { db } = useApp(); const t = compComplantationTexte(db, comp); if (!t) return null;
  return <div className="mt-2 text-xs text-ink2" data-comp-complantation="">🌿 {t}</div>;
}
