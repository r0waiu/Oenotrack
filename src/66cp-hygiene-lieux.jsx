/* ============ PRODUITS D'HYGIÈNE PAR LIEU D'EMPLOI (0.162.0-alpha.1) — moteur : 16co-hygiene-lieux.js
   Zones à cocher sur la fiche, pastilles, fiche allégée d'un produit hors du chai, filtre ; les réglages sont dans Paramètres › Lieux (68ba). */
// formulaire du produit : lieux à cocher ; aucun = partout
function HygLieuxChoix({ f, onChange, label, aide, devines }) {
  const L = hygProduitLieux(f); const D = (devines || []).filter((x) => hygLieuConnu(x) && !L.includes(x)); // 0.197.0-alpha.1 : lieux cités par la fiche technique, à confirmer
  const O = HYG_ZONES.filter((x) => hygLieuConnu(x[0]) && (!(x[2] && x[2].masque) || L.includes(x[0])));
  return (<Group label={label || 'Lieux d’emploi'} champ="lieux" help={aide || (L.length ? 'Proposé d’abord pour ces lieux ; ailleurs, en fin de liste avec une alerte.' : 'Aucun lieu coché : utilisable partout, sans contrôle.')}>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label || 'Lieux d’emploi'} data-hyg-lieux-choix="">{O.map(([id, l]) => <button key={id} type="button" className={cx('opr-tog', L.includes(id) && 'on')} aria-pressed={L.includes(id)} onClick={() => onChange(L.includes(id) ? L.filter((x) => x !== id) : [...L, id])} data-hyg-lieu={id}>{l}</button>)}</div>
    {D.length ? <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm" data-hyg-lieux-devines={D.join(' ')}><span className="text-ink2">Cités par la fiche technique :</span>{D.map((x) => <Chip key={x} tone="info">{hygLieuNom(x)}</Chip>)}<Btn size="sm" onClick={() => onChange([...L, ...D])} data-hyg-lieux-devines-ok="">Cocher ces lieux</Btn></div> : null}
  </Group>);
}
function HygLieuxPastilles({ p, className }) {
  const L = hygProduitLieux(p); if (!L.length) return null;
  return <span className={cx('inline-flex flex-wrap gap-1', className)} data-hyg-lieux={p.id}>{L.map((l) => <Chip key={l} title="Lieu d’emploi" data-hyg-lieu-pastille={l}>{hygLieuNom(l)}</Chip>)}</span>;
}
// produit hors du chai : contact alimentaire, revendications et rinçage repliés (ouverts si l'un est renseigné)
function HygProductionBloc({ f, children }) {
  const { db } = useApp(); if (!hygProduitLeger(db, f)) return children;
  const ouvert = !!(f.contactAlimentaire || f.rincage === 'oui' || (f.revendications || []).length || (f.horsChai || []).length);
  return (<details className="rounded-md border border-line p-3" open={ouvert} data-hyg-leger={ouvert ? 'renseigne' : 'replie'}>
    <summary className="cursor-pointer text-sm">Rinçage, contact alimentaire et revendications (inutiles pour un produit employé hors du chai)</summary><div className="mt-2 space-y-3">{children}</div></details>);
}
const HygLieuFiltre = ({ value, onChange }) => <SI plain value={value} onChange={onChange} placeholder="Tous les lieux" style={{ width: 'auto' }} options={hygLieuxOptions(value)} aria-label="Lieu d’emploi" />;
// Hygiène › Réglages : les lieux et les zones se règlent à un seul endroit, Paramètres › Lieux (demande de l'exploitation) ; un profil sans accès
// aux paramètres garde ici les zones, le chai et les locaux
function HygLieuxReglages() {
  const { db } = useApp(); const creer = useCreerLieu();
  if (!creer.possible) return <><LieuxZonesSec /><LieuxLocauxCourants /><LieuxElementsSec pieces /></>;
  const Z = hygListeItems(db, 'hygZones').filter((z) => !z.masque && z.id !== 'autre'); const n = locauxDe(db).filter((l) => localActif(l) && !l.elementDe).length;
  return (<Sec title="Lieux : zones de nettoyage, pièces, éléments et plans" right={<Btn kind="primary" onClick={() => creer.ouvrir({ quoi: 'zones' })} data-lieux-ouvrir="">Ouvrir Paramètres › Lieux</Btn>} data-hyg-lieux-reglages="">
    <p className="help mb-2">Les zones de nettoyage, les zones du chai, les pièces et les éléments à nettoyer se règlent au même endroit que vos sites, zones de cuverie et emplacements de cave.</p>
    <div className="flex flex-wrap gap-1.5" data-hyg-lieux-zones={Z.length}>{Z.map((z) => <Chip key={z.id}>{z.label}</Chip>)}<Chip tone="info">{`${n} pièce(s) et élément(s) à nettoyer`}</Chip></div>
  </Sec>);
}
