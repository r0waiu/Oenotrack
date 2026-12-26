/* ============ FORMULAIRES PROPRES PERSONNALISABLES (0.115.0-alpha.1, audit des opérations OP48) ============
   useFormPropre : même personnalisation que les autres opérations pour la mise en flacons, le mutage, l'encuvage, l'écoulage et le
   pressurage des marcs, la cuve close et le suivi du levain — « ⚙ Personnaliser ce formulaire », champs masqués affichables, champs
   personnalisés en haut et en bas, contrôle des champs obligatoires. Moteur : 14c-formulaires-propres.js. */
// état initial d'un formulaire propre : valeurs des champs personnalisés (correction) ou valeurs par défaut (nouvelle saisie)
function formPropreInit(db, catId, type, f, old) {
  if (old) return { ...f, champs: champsEtat(old), ...(Array.isArray(old.equipementIds) && f.equipementIds === undefined ? { equipementIds: [...old.equipementIds] } : {}) };
  return formulaireDefauts(db, catId, type, { champs: {}, ...f });
}
function useFormPropre(catId, type, f, setF, old) {
  const { db, uid, secu, openEnsuite } = useApp(); const erreur = useErreurFiche();
  const niveau = structureNiveau(db, uid); // 0.201.0-alpha.1 : niveau « Essentiel » — champs peu utilisés rangés dans « Plus de champs »
  const cfg = useMemo(() => formulaireDe(db, catId, { niveau, type }), [db, catId, niveau, type]); const plus = useChampsPlus();
  const [tout, setTout] = useState(false); const [ed, setEd] = useState(false);
  useMontreMasques(cfg, type, setTout);
  const etat = useMemo(() => fcEtat(cfg, type, f, fcContexte(db, getR(db, isoOK(f.date) ? f.date : undefined), f)), [cfg, type, f, db]); // 0.116.0-alpha.1 : champs conditionnels
  const cfgv = { cfg, type, tout, etat, plus, rempli: (k) => formulaireChampRempli(db, type, k, f) };
  const nMasques = champsStd(type).filter((c) => champEffectif(cfg, type, c.k).vis === 'masque').length;
  const peut = !secu || niveauModule(db, uid, 'params') === 'ecriture';
  const upd = (p) => setF((x) => ({ ...x, ...p }));
  const barre = nMasques || peut ? <div className="cf-barre" data-form-propre={catId}>
    {nMasques ? <button type="button" className="linkish" onClick={() => setTout(!tout)} aria-pressed={tout}>{tout ? 'Cacher les champs masqués' : `Afficher tous les champs (${nMasques} masqué${nMasques > 1 ? 's' : ''})`}</button> : null}
    {peut ? <button type="button" className="linkish" onClick={() => setEd(true)} data-form-propre-personnaliser="" title="Choisir les champs affichés, obligatoires, leurs valeurs par défaut, et ajouter vos propres champs">⚙ Personnaliser ce formulaire</button> : null}
  </div> : null;
  const debut = <ChampsPerso defs={cfg.perso.filter((p) => p.position === 'debut')} tous={cfg.perso} f={f} upd={upd} type={type} />;
  // 0.191.0-alpha.1 : corrections gardées et motif (le carnet de pressoir a déjà le motif de son registre)
  const fin = <><ChampsPerso defs={cfg.perso.filter((p) => p.position !== 'debut')} tous={cfg.perso} f={f} upd={upd} type={type} /><ChampsPlusBloc />{old && old.id && type !== 'marc' ? <EcrSuivi kind={catId === 'habillage' || catId === 'carton' ? 'hab' : 'op'} id={old.id} date={old.date} /> : null}</>;
  const editeur = ed ? <FormulaireEditor catId={catId} type={type} onClose={() => setEd(false)} /> : null;
  // contrôle avant l'enregistrement : faux (rien à enregistrer, l'erreur est montrée sous le champ) ou vrai
  const verifier = () => { const e = formPropreErreur(db, catId, type, f, old); if (e) { erreur(e.msg, e.champ); return false; } return true; };
  // 0.179.0-alpha.1 : « Ensuite ? » après une nouvelle saisie (r = résultat de l'enregistrement)
  const ensuite = (r) => { if (!old && r && r.ok && r.op) ensuiteApres(db, catId, f, r.op, openEnsuite); };
  return { cfgv, barre, debut, fin, editeur, verifier, ensuite };
}
