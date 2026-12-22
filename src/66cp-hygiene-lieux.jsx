/* ============ PRODUITS D'HYGIÈNE PAR LIEU D'EMPLOI (0.162.0-alpha.1) — moteur : 16co-hygiene-lieux.js
   Lieux à cocher sur la fiche, pastilles, fiche allégée d'un produit hors production, réglages (lieux de production, lieux des zones, locaux). */
// formulaire du produit : lieux à cocher ; aucun = partout
function HygLieuxChoix({ f, onChange }) {
  const L = hygProduitLieux(f); const O = HYG_LIEUX.filter((x) => !(x[2] && x[2].masque) || L.includes(x[0]));
  return (<Group label="Lieux d’emploi" champ="lieux" help={L.length ? 'Proposé d’abord pour ces lieux ; ailleurs, en fin de liste avec une alerte.' : 'Aucun lieu coché : utilisable partout, sans contrôle.'}>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lieux d’emploi" data-hyg-lieux-choix="">{O.map(([id, l]) => <button key={id} type="button" className={cx('opr-tog', L.includes(id) && 'on')} aria-pressed={L.includes(id)} onClick={() => onChange(L.includes(id) ? L.filter((x) => x !== id) : [...L, id])} data-hyg-lieu={id}>{l}</button>)}</div>
  </Group>);
}
function HygLieuxPastilles({ p, className }) {
  const L = hygProduitLieux(p); if (!L.length) return null;
  return <span className={cx('inline-flex flex-wrap gap-1', className)} data-hyg-lieux={p.id}>{L.map((l) => <Chip key={l} title="Lieu d’emploi" data-hyg-lieu-pastille={l}>{hygLieuNom(l)}</Chip>)}</span>;
}
// produit hors production : contact alimentaire, revendications et rinçage repliés (ouverts si l'un est renseigné)
function HygProductionBloc({ f, children }) {
  const { db } = useApp(); if (!hygProduitLeger(db, f)) return children;
  const ouvert = !!(f.contactAlimentaire || f.rincage === 'oui' || (f.revendications || []).length || (f.horsChai || []).length);
  return (<details className="rounded-md border border-line p-3" open={ouvert} data-hyg-leger={ouvert ? 'renseigne' : 'replie'}>
    <summary className="cursor-pointer text-sm">Rinçage, contact alimentaire et revendications (inutiles pour un produit hors production)</summary><div className="mt-2 space-y-3">{children}</div></details>);
}
const HygLieuFiltre = ({ value, onChange }) => <SI plain value={value} onChange={onChange} placeholder="Tous les lieux" style={{ width: 'auto' }} options={hygLieuxOptions(value)} aria-label="Lieu d’emploi" />;
// Hygiène › Réglages
function HygLieuxCard() {
  const { db, act, uid } = useApp(); const ecr = peut(db, uid, 'hygiene', 'ecriture');
  const LX = hygListeItems(db, 'hygLieux').filter((x) => !x.masque); const zones = hygListeItems(db, 'hygZones').filter((z) => !z.masque);
  const locaux = locauxDe(db).filter(localActif); const M = hygLocauxCourantsManquants(db);
  const basc = (z, l) => { const A = hygZoneLieux(db, z); act((d) => hygZoneLieuxSet(d, z, A.includes(l) ? A.filter((x) => x !== l) : [...A, l], uid), 'Lieux de la zone enregistrés.'); };
  const PL = hygPlaces(db); const nR = PL.filter((p) => hygPlaceRegle(db, p.cle)).length; const multi = (db.sites || []).length > 1; const siteNom = (sid) => ((db.sites || []).find((s) => s.id === sid) || {}).nom || '';
  const relier = (p, v) => act((d) => (v === '_nouveau' ? hygLieuDepuisPlace(d, p.cle, uid) : hygPlaceLieuSet(d, p.cle, v, uid)), v === '_nouveau' ? 'Lieu d’emploi créé et relié.' : 'Lieu relié.');
  return (<Sec title="Lieux d’emploi : bureaux, cave, sanitaires…" data-hyg-lieux-reglages="">
    <p className="help mb-3">Chaque produit d’hygiène peut être réservé à un ou plusieurs lieux (sur sa fiche). Ces réglages disent à quel lieu correspondent vos zones et vos locaux. Les lieux se renomment et se complètent dans les listes ci-dessous.</p>
    <div className="lbl mb-1">Lieux de production</div>
    <p className="help mb-1">Les produits réservés aux lieux non cochés ont une fiche allégée : sans contact alimentaire, revendications ni rinçage. La sécurité (FDS, protections) reste toujours demandée.</p>
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">{LX.map((x) => { const on = hygLieuProduction(db, x.id); return <span key={x.id} data-hyg-lieu-production={x.id} data-hyg-lieu-production-etat={on ? 'oui' : 'non'}><Check checked={on} disabled={!ecr} onChange={() => act((d) => hygLieuProductionSet(d, x.id, !on), 'Lieu de production enregistré.')} label={x.label} /></span>; })}</div>
    <details className="mb-3" data-hyg-lieux-zones=""><summary className="cursor-pointer text-sm font-semibold">Lieux de chaque zone du plan de nettoyage</summary>
      <div className="mt-2 space-y-2">{zones.map((z) => { const A = hygZoneLieux(db, z.id); return (<div key={z.id} className="flex flex-wrap items-center gap-1.5" data-hyg-zone-lieux={z.id}>
        <span className="text-sm" style={{ minWidth: 190 }}>{z.label}</span>{LX.map((x) => <button key={x.id} type="button" className={cx('opr-tog', A.includes(x.id) && 'on')} aria-pressed={A.includes(x.id)} aria-label={`${z.label} : ${x.label}`} disabled={!ecr} onClick={() => basc(z.id, x.id)} data-hyg-zone-lieu={x.id}>{x.label}</button>)}</div>); })}</div></details>
    {PL.length ? <details className="mb-3" open={nR > 0 || PL.length <= 12} data-hyg-places={PL.length}><summary className="cursor-pointer text-sm font-semibold">{`Vos sites, zones du plan de cave et emplacements de cave (${PL.length})`}</summary>
      <p className="help mt-1">Reliez les lieux déjà saisis dans l’application à un lieu d’emploi : les cuves, le matériel et les locaux qui s’y trouvent le suivent. « ＋ Local à nettoyer » l’ajoute aux cibles du journal et du plan, sans le ressaisir ; son nom suit celui du lieu.</p>
      <div className="mt-2 space-y-2">{PL.map((p) => { const v = hygPlaceRegle(db, p.cle); const h = v ? '' : hygPlaceLieu(db, p.cle); const loc = hygPlaceLocal(db, p.cle); const meme = LX.some((x) => norm(x.label) === norm(p.nom)); return (<div key={p.cle} className="flex flex-wrap items-center gap-2 text-sm" data-hyg-place={p.cle}>
        <span className="min-w-0" style={{ flex: '1 1 200px' }}><b translate="no">{p.nom}</b> <span className="text-xs text-ink2">{HYG_PLACE_TYPES[p.type]}</span>{multi && p.type !== 'site' ? <span className="text-xs text-ink2" translate="no">{` · ${siteNom(p.siteId)}`}</span> : null}</span>
        <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 260 }} value={v} disabled={!ecr} onChange={(e) => relier(p, e.target.value)} aria-label={`Lieu d’emploi de ${p.nom}`}><option value="">{h ? `Par défaut : ${hygLieuNom(h)}` : 'Non relié'}</option>{LX.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}{v || meme ? null : <option value="_nouveau">{`＋ Créer le lieu « ${p.nom} »`}</option>}</ListeSelect>
        {loc ? <Chip tone="ok" data-hyg-place-local={loc.id}>dans vos locaux à nettoyer</Chip> : ecr ? <Btn size="sm" onClick={() => act((d) => hygLocalDepuisPlace(d, p.cle), 'Local ajouté : il est proposé dans le journal et le plan.')} data-hyg-place-ajouter={p.cle}>＋ Local à nettoyer</Btn> : null}</div>); })}</div></details> : null}
    <details open={locaux.some((l) => l.lieu)} data-hyg-lieux-locaux=""><summary className="cursor-pointer text-sm font-semibold">{`Lieu de chaque local (${locaux.length})`}</summary>
      <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,300px),1fr))' }}>{locaux.map((l) => <label key={l.id} className="flex items-center justify-between gap-2 text-sm" data-hyg-local-lieu={l.id}><span className="min-w-0" translate="no">{l.label}</span>
        <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 190 }} value={hygLieuConnu(l.lieu) ? l.lieu : ''} disabled={!ecr} onChange={(e) => act((d) => hygLocalLieuSet(d, l.id, e.target.value), 'Lieu du local enregistré.')} aria-label={`Lieu de ${l.label}`}><option value="">{l.place && hygPlaceLieu(db, l.place) ? `Par défaut : ${hygLieuNom(hygPlaceLieu(db, l.place))}` : 'Selon le plan'}</option>{LX.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</ListeSelect></label>)}</div></details>
    {M.length && ecr ? <div className="mt-3"><Btn onClick={() => act((d) => hygLocauxCourantsAjouter(d), 'Locaux ajoutés à votre liste.')} data-hyg-locaux-courants={M.length}>{`＋ Ajouter les locaux courants (${M.length})`}</Btn><p className="help mt-1" translate="no">{M.map((x) => x.label).join(' · ')}</p></div> : null}
  </Sec>);
}
