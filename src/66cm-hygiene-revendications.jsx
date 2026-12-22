/* ============ PRODUITS D'HYGIÈNE PAR REVENDICATION (0.157.0-alpha.1) — moteur : 16cn-hygiene-revendications.js
   Statut de chaque revendication sur la fiche du produit (autorisé partout, hors chai seulement, non autorisé), pastilles, zones du chai. */
// formulaire du produit : une liste par revendication ; tout « Non autorisé » = non renseigné (comme avant : rien de coché)
function HygRevChoix({ f, setF, maint }) {
  const val = (q) => ((f.revendications || []).includes(q) ? 'partout' : (f.horsChai || []).includes(q) ? 'horsChai' : 'interdit');
  const choisir = (q, v) => setF((x) => ({ ...x, revendications: [...(x.revendications || []).filter((y) => y !== q), ...(v === 'partout' ? [q] : [])], horsChai: [...(x.horsChai || []).filter((y) => y !== q), ...(v === 'horsChai' ? [q] : [])] }));
  const Q = QUALIFS.filter((q) => !q.masque || (f.revendications || []).includes(q.id) || (f.horsChai || []).includes(q.id));
  const rien = !(f.revendications || []).length && !(f.horsChai || []).length;
  return (<Group label="Utilisable pour les vins (d’après la fiche technique ou l’attestation du fournisseur)" help={maint ? (rien ? 'Rien de renseigné : aucun contrôle. « Hors chai seulement » : signalé non conforme sur un matériel en contact avec le moût ou le vin.' : '« Hors chai seulement » et « Non autorisé » : signalés non conformes sur un matériel en contact avec le moût ou le vin quand un vin de cette revendication est en cave.') : rien ? 'Rien de renseigné : aucun contrôle. « Hors chai seulement » : toléré hors du chai (locaux, extérieur), signalé non conforme sur une cuve ou une zone du chai.' : '« Hors chai seulement » : toléré hors du chai, signalé non conforme sur une cuve ou une zone du chai. « Non autorisé » : signalé partout dans le chai.'}>
    <div className="flex flex-wrap gap-x-4 gap-y-2" data-hyg-rev-choix="">{Q.map((q) => (<label key={q.id} className="flex items-center gap-2 text-sm" data-hyg-rev={q.id}><span translate="no">{q.code}</span>
      <ListeSelect className="inp" style={{ width: 'auto' }} value={val(q.id)} onChange={(e) => choisir(q.id, e.target.value)} aria-label={`Statut pour ${q.code}`} data-hyg-rev-statut={val(q.id)}>{HYG_REV_STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></label>))}</div>
  </Group>);
}
// pastilles du produit : « Hors chai seulement (Demeter) », « Non autorisé (BIO) »
function HygRevPastilles({ p, className }) {
  const { db } = useApp(); const P = hygRevPastilles(db, p); if (!P.length) return null;
  return (<span className={cx('inline-flex flex-wrap gap-1', className)} data-hyg-rev-pastilles={p.id}>{P.map((x) => <Chip key={x.statut} tone={x.statut === 'horsChai' ? 'warn' : 'bad'} data-hyg-rev-pastille={x.statut}>{x.texte}</Chip>)}</span>);
}
// Hygiène › Réglages : zones du plan de nettoyage qui font partie du chai (les contenants en font toujours partie)
function HygChaiCard() {
  const { db, act, uid } = useApp(); const ecr = peutModule(db, uid, 'hygiene', 'ecriture'); const Z = hygChaiZones(db);
  const zones = typeof hygListeItems === 'function' ? hygListeItems(db, 'hygZones').filter((z) => !z.masque || Z.includes(z.id)) : HYG_ZONES.map(([id, label]) => ({ id, label }));
  const basculer = (id) => act((d) => hygChaiSet(d, Z.includes(id) ? Z.filter((x) => x !== id) : [...Z, id], uid), 'Zones du chai enregistrées.');
  return (<Sec title="Zones du chai (produits « hors chai seulement »)" data-hyg-chai="">
    <p className="help mb-2">Un produit d’hygiène « hors chai seulement » pour une revendication est signalé non conforme sur une cuve ou un contenant, et sur ce qui est nettoyé dans les zones cochées (d’après les lignes du plan de nettoyage).</p>
    <div className="flex flex-wrap gap-x-4 gap-y-1">{zones.map((z) => <span key={z.id} data-hyg-chai-zone={z.id} data-hyg-chai-coche={Z.includes(z.id) ? 'oui' : 'non'}><Check checked={Z.includes(z.id)} disabled={!ecr} onChange={() => basculer(z.id)} label={z.label} /></span>)}</div>
  </Sec>);
}
