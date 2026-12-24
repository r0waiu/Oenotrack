/* Œnotrack 0.185.0-alpha.1 — statut, SIRET et n° de TVA d'un partenaire (moteur : 16zba-statuts-partenaires.js). */
// ligne d'identification d'un document remis au partenaire (relevé d'apports, relevé de compte)
function PartenaireIdents({ p }) {
  const n = [partenaireSiret(p) ? `SIRET ${partenaireSiret(p)}` : '', partenaireTva(p)].filter(Boolean).join(' · '); const s = partenaireStatutLabel(p); if (!s && !n) return null;
  return <p className="text-sm" data-partenaire-idents="">{s ? <span>{s}</span> : null}{s && n ? ' · ' : null}{n ? <span className="num" translate="no">{n}</span> : null}</p>;
}
function PartenaireStatutChamps({ id, f, set }) {
  const { db } = useApp(); const S = partenaireStatutsProposes(db, f.statutPro); const ch = S.some((x) => x.champagne); const prop = tvaDeSiret(f.siret); const double = partenaireSiretPris(db, f.siret, id); const e1 = siretErreur(f.siret); const e2 = tvaErreur(f.tva);
  return (<Group label="Statut et identifiants" champ="statutPro">
    <div className="grid2" data-partenaire-statut-champs="">
      <Field label="Statut" help={ch ? 'Repris par les contrats d’achat et le tirage à façon.' : undefined}><SI plain value={f.statutPro} onChange={(v) => set('statutPro', v)} options={[{ value: '', label: 'Non précisé' }, ...S.map((x) => ({ value: x.id, label: x.label, group: ch ? (x.champagne ? 'Champagne' : 'Autres statuts') : undefined }))]} aria-label="Statut du partenaire" data-partenaire-statut="" /></Field>
      <Field label="SIRET" champ="siret" help={siretChiffres(f.siret).length === 14 && e1 ? `⚠ ${e1}` : double ? <span><span>⚠ Déjà donné à un autre partenaire :</span> <span translate="no">{double.nom}</span></span> : '14 chiffres : la clé est contrôlée.'}><TI value={f.siret} onChange={(v) => set('siret', v)} inputMode="numeric" aria-label="SIRET du partenaire" data-partenaire-siret="" /></Field>
      <Field label="N° de TVA" champ="tva" help={!e2 && tvaSiretDiffere(f.siret, f.tva) ? '⚠ Ce n° ne correspond pas au SIRET.' : 'Repris par les titres de mouvement.'}><span className="flex gap-1"><TI value={f.tva} onChange={(v) => set('tva', v)} aria-label="N° de TVA du partenaire" data-partenaire-tva="" />{prop && tvaNorm(f.tva) !== prop ? <Btn size="sm" onClick={() => set('tva', prop)} data-partenaire-tva-proposer="">Proposer</Btn> : null}</span></Field>
    </div>
  </Group>);
}
