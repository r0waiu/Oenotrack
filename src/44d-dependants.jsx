/* ============ DÉPENDANCES : CONFIRMATION AVANT DE MODIFIER OU DE SUPPRIMER (0.58.0-alpha.2, audit lot B) ============
   Choix validé « dépendances = confirmation » : une modification qui rend introuvable une portion, une préparation, un apport ou un lot dont
   d'autres opérations ont besoin, ou la suppression d'une opération dont les lots portent des analyses, documents, opérations à réaliser ou
   sont sources de cuvées prévues, est refusée par le moteur sauf confirmation (opts.forcer). Ici : le dialogue (danger) qui les liste, puis
   l'enregistrement avec confirmation. Après une suppression confirmée, rien d'autre n'est effacé (analyses et documents restent rattachés
   à l'ancien lot) ; un jaugeage de recalage lié ne se supprime jamais seul (le moteur l'explique). */
function DependantsListe({ intro, items }) {
  const L = items || [];
  return (
    <div data-dependants="">
      {intro ? <p>{intro}</p> : null}
      <ul className="list-disc pl-5 mt-2 space-y-1">{L.slice(0, 12).map((x, i) => <li key={i} data-dependant="">{x}</li>)}{L.length > 12 ? <li>… (+{L.length - 12})</li> : null}</ul>
    </div>
  );
}
// une ligne par opération ou élément, en morceaux traduits séparément (nom de l'opération, date, avertissement ; codes de lot non traduits)
const depOpTexte = (x) => <><span>{x.nom}</span> · {fmtDate(x.date)}{x.msg ? <> — <span>{x.msg}</span></> : null}</>;
const depLienTexte = (x) => <><span>{OP_LIEN_NOMS[x.type] || x.type}</span>{x.nom ? <> · <span translate="no">{x.nom}</span></> : null}{x.lot ? <> · <span>Lot</span> <span translate="no">{x.lot}</span></> : null}{x.date ? ` · ${fmtDate(x.date)}` : null}</>;
// dialogue d'une modification qui casse des opérations dépendantes (dependants : [{ nom, date, msg }]) → true si confirmée
function depConfirmerModif(confirm, dependants) {
  return confirm({ title: 'Modifier quand même ?', danger: true, ok: 'Enregistrer quand même',
    body: <DependantsListe intro="Cette modification touche des opérations enregistrées ensuite, qui en dépendent : elles ne retrouveront plus leur cuve, leur lot ou leur préparation. Vérifiez-les après l’enregistrement." items={dependants.map(depOpTexte)} /> });
}
// enregistrement par act avec confirmation des dépendances : fn(d, opts) ; essai à blanc sur une copie (modification seulement)
function useActDependants() {
  const { db, confirm } = useApp(); const act = useActFiche();
  return useCallback(async (fn, msg, edition) => {
    if (edition) {
      let r0 = null; try { r0 = fn(clone(db), {}); } catch (e) { r0 = null; }
      if (r0 && r0.ok === false && r0.confirmer && Array.isArray(r0.dependants) && r0.dependants.length) {
        if (!(await depConfirmerModif(confirm, r0.dependants))) return r0;
        return act((d) => fn(d, { forcer: true }), msg);
      }
    }
    return act((d) => fn(d, {}), msg);
  }, [db, confirm, act]);
}
// suppression d'une opération : une seule confirmation (danger), qui liste ce qui reste rattaché à ses lots ; fn(d, opts) supprime
async function opSupprimerDemander({ db, confirm, act }, op, o) {
  const x = o || {}; const fn = x.fn || ((d, opts) => opDelete(d, op.id, opts));
  if ((db.ops || []).some((y) => y && y.recalageId === op.id)) return act((d) => fn(d, {}), x.msg); // jaugeage de recalage lié : refus expliqué par le moteur
  const liens = opSupprimerLiens(db, op);
  const ok = await confirm({ title: x.titre || 'Supprimer cette opération ?', danger: true, ok: liens.length ? 'Supprimer quand même' : (x.ok || 'Supprimer'),
    body: liens.length ? <div className="space-y-2">{x.corps ? <p>{x.corps}</p> : null}<DependantsListe intro="Éléments rattachés aux lots de cette opération : ils restent dans la base, rattachés à l’ancien lot." items={liens.map(depLienTexte)} /></div> : x.corps });
  if (!ok) return null;
  return act((d) => fn(d, liens.length ? { forcer: true } : {}), x.msg || 'Opération supprimée.');
}
