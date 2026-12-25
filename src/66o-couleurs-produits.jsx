/* ============ COULEURS DES PRODUITS SUR LES IMPRESSIONS — interface (0.168.0-alpha.1) ============
   Moteur : 16cw-couleurs-produits.js. Un même bloc de réglage pour les listes (66n), les fiches de sécurité (66b) et le plan de nettoyage (66h) :
   couleur selon…, étendue, légende, et les couleurs elles-mêmes (communes à toutes les impressions et à toute l'équipe).
   Les couleurs sont écrites dans la page (style), jamais ajoutées par le CSS : le PDF les dessine telles quelles. */
// style d'un fond clair (rien pour « bandeau » ou un produit sans couleur) ; C = cpDe(…), c = réglage
const cpStyle = (C, c) => (c && c.etendue === 'fond' && C && C.length ? { backgroundColor: cpFond(C[0].couleur) } : undefined);
// bandeau de couleur vive sous le nom : une part par valeur ; avec un fond clair, seulement quand il y a plusieurs couleurs
function CpBandeau({ C, c, haut }) {
  if (!C || !C.length || (c.etendue === 'fond' && C.length < 2)) return null;
  return <div className="cp-bandeau" style={{ height: haut || 7 }} data-cp-bandeau={C.map((x) => x.id).join(' ')}>{C.map((x) => <div key={x.id} style={{ backgroundColor: x.couleur }} />)}</div>;
}
// légende imprimée : couleurs employées seulement
function CpLegende({ L, c }) {
  if (!L || !c.legende) return null;
  return (<div className="cp-legende pdf-blk" data-cp-legende={c.param}><b><span>{L.titre}</span>{L.rev ? <span translate="no">{` ${L.rev}`}</span> : null}<span translate="no">{LANGUE === 'fr' ? ' : ' : ': '}</span></b>
    {L.valeurs.map((v) => <span key={v.id} className="cp-leg" data-cp-leg={v.id}><span className="cp-pastille" style={{ backgroundColor: c.etendue === 'fond' ? cpFond(v.couleur) : v.couleur, borderColor: v.couleur }} /><span>{v.label}</span></span>)}</div>);
}
// une couleur à régler : sélecteur, libellé, retour à la proposition
function CpLigne({ couleur, label, donnee, modifiee, peut, onChange, onRetour, cle }) {
  return (<div className="cp-ligne" data-cp-valeur={cle} data-cp-couleur={couleur || ''}>
    {peut ? <ColorInp value={couleur || '#d8d8d8'} onChange={onChange} label={label} /> : <span className="cp-pastille grande" style={{ backgroundColor: couleur || 'transparent' }} />}
    <span className="min-w-0 flex-1" translate={donnee ? 'no' : undefined}>{label}</span>{!couleur ? <span className="help">sans couleur</span> : null}
    {peut && modifiee ? <Btn size="sm" kind="ghost" onClick={onRetour} aria-label={`Revenir à la couleur proposée : ${label}`} data-cp-retour={cle}>↺</Btn> : null}</div>);
}
/* bloc de réglage — dom : catalogue ; c, set : réglage de cette impression ; produits : ceux de l'impression (couleurs employées d'abord) */
function CpReglage({ dom, c, set, produits, params }) {
  const { db, act, uid } = useApp(); const Q = hygQualifsExploitation(db); const [tout, setTout] = useState(false);
  const peut = c.param === 'propre' ? LP_DOMAINES[lpDomaine(dom)].modules.some((x) => niveauModule(db, uid, x) === 'ecriture') : cpPeutRegler(db, uid);
  const employes = useMemo(() => new Set((produits || []).flatMap((p) => cpDe(db, dom, p, c)).map((x) => x.id)), [db, dom, produits, c.param, c.rev]); // eslint-disable-line
  const V = cpValeurs(dom, c.param); const vus = V.filter((x) => employes.has(x[0])); const reste = V.filter((x) => !employes.has(x[0])); const modif = V.some((x) => cpModifiee(db, dom, c.param, x[0]));
  const ligne = ([id, label]) => <CpLigne key={id} cle={id} label={label} peut={peut} couleur={cpCouleur(db, dom, c.param, id)} modifiee={cpModifiee(db, dom, c.param, id)} onChange={(h) => act((d) => cpCouleurSet(d, dom, c.param, id, h, uid))} onRetour={() => act((d) => cpCouleurSet(d, dom, c.param, id, '', uid))} />;
  const P = (produits || []).filter((p) => p.id && !p.sansFiche); const sans = P.filter((p) => !cpPropre(p)).length;
  return (<div className="space-y-3" data-cp-reglage={c.param}>
    <ImpChoix label="Couleur selon" nom="cp-param" value={c.param} options={params || cpParams(dom)} onChange={(v) => set({ ...c, param: v, rev: v === 'rev' ? cpRev(db, c) : c.rev })} />
    {c.param === 'rev' && Q.length > 1 ? <Field label="Revendication"><SI plain value={cpRev(db, c)} onChange={(v) => set({ ...c, rev: v })} options={Q.map((q) => ({ value: q, label: qLabel(q) }))} aria-label="Revendication qui donne la couleur" /></Field> : null}
    {c.param ? <><ImpChoix label="Étendue de la couleur" nom="cp-etendue" value={c.etendue} options={CP_ETENDUES} onChange={(v) => set({ ...c, etendue: v })} />
      {c.param !== 'propre' ? <div data-cp-legende-case=""><Check checked={c.legende} onChange={(v) => set({ ...c, legende: v })} label="Imprimer la légende des couleurs" /></div> : null}
      {c.param === 'type' ? null : <div><div className="lbl mb-1">Couleurs</div>
        <p className="help mb-2">{c.param === 'propre' ? 'La couleur de chaque produit, par exemple celle de son bidon : elle est gardée sur sa fiche et reprise par toutes les impressions.' : peut ? 'Une couleur changée ici vaut pour toutes les impressions et pour toute l’équipe.' : 'Couleurs réglées pour toute l’équipe.'}</p>
        {c.param === 'propre' ? <><div className="cp-lignes">{P.map((p) => <CpLigne key={p.id} cle={p.id} donnee label={hygNomAffiche(p)} peut={peut} couleur={cpPropre(p)} modifiee={!!p.couleurFond} onChange={(h) => act((d) => cpProduitCouleurSet(d, dom, p.id, h))} onRetour={() => act((d) => cpProduitCouleurSet(d, dom, p.id, ''))} />)}</div>{sans ? <p className="help mt-1" data-cp-sans={sans}>{`${sans} produit(s) sans couleur : ils restent sur fond blanc.`}</p> : null}</>
          : <><div className="cp-lignes">{vus.map(ligne)}{tout ? reste.map(ligne) : null}</div>
            <div className="mt-2 flex flex-wrap gap-2">{reste.length ? <Btn size="sm" onClick={() => setTout(!tout)} aria-expanded={tout} data-cp-autres="">{tout ? 'Seulement les couleurs employées' : `Autres valeurs (${reste.length})`}</Btn> : null}
              {peut && modif ? <Btn size="sm" onClick={() => act((d) => cpCouleursOrigine(d, dom, c.param, uid), 'Couleurs proposées rétablies.')} data-cp-origine="">↺ Couleurs proposées</Btn> : null}</div></>}</div>}</> : null}
  </div>);
}
const cpResume = (dom, c) => (c.param ? (cpParams(dom).find((p) => p.id === c.param) || {}).label : 'Aucune couleur');
// rubrique repliable commune aux fenêtres d'impression
const CpSec = ({ dom, c, set, produits }) => <LpSec id="couleurs" titre="🎨 Couleurs des produits" resume={cpResume(dom, c)}><CpReglage dom={dom} c={c} set={set} produits={produits} /></LpSec>;
// champ de la fiche d'un produit
function CpChampProduit({ f, set }) {
  const mot = cpCouleurMot(f.couleur); const h = impHex(f.couleurFond);
  return (<Group label="Couleur sur les impressions" help={h ? 'Fond ou bandeau des listes, des fiches de sécurité et du plan de nettoyage.' : mot ? 'Reconnue d’après « Couleur du produit ».' : 'Facultative : par exemple celle du bidon.'}>
    <div className="flex items-center gap-2" data-cp-champ={h || ''}><ColorInp value={h || mot || '#d8d8d8'} onChange={(v) => set('couleurFond', v)} label="Couleur sur les impressions" />{h ? <Btn size="sm" onClick={() => set('couleurFond', '')} data-cp-champ-retirer="">Retirer</Btn> : <span className="help">{mot ? 'proposée' : 'sans couleur'}</span>}</div></Group>);
}
// réglage des fiches de sécurité, retenu sur l'appareil (avec le dernier modèle de liste)
const cpFichesLire = (dom) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; return cpReglageNorm(dom, (x.fiches || {})[dom]); } catch (e) { return cpReglageNorm(dom, null); } };
const cpFichesEcrire = (dom, c) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; localStorage.setItem(LP_PREF_CLE, JSON.stringify({ ...x, fiches: { ...(x.fiches || {}), [dom]: c } })); } catch (e) { /* choix non gardé */ } };
