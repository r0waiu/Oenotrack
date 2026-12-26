/* ============ COULEURS DES PRODUITS SUR LES IMPRESSIONS — interface (0.168.0-alpha.1) ============
   Moteur : 16cw-couleurs-produits.js. Un même bloc de réglage pour les listes (66n), les fiches de sécurité (66b) et le plan de nettoyage (66h) :
   fond des cases selon…, bandeau sous le nom selon…, légende, et les couleurs elles-mêmes (communes à toutes les impressions et à toute l'équipe).
   Les couleurs sont écrites dans la page (style), jamais ajoutées par le CSS : le PDF les dessine telles quelles. */
/* 0.202.0-alpha.1 — deux critères indépendants : « Fond des cases selon » et « Bandeau sous le nom selon ». Les impressions reçoivent des
   teintes T = { fond: [couleurs], bandeau: [parts] } (cpTeintes, cpPlanTeintes, planMaintTeintes) et une légende par critère (cpLegendes). */
// style d'un fond clair (rien pour un produit sans couleur de fond) ; T = teintes
const cpStyle = (T) => (T && T.fond && T.fond.length ? { backgroundColor: cpFond(T.fond[0].couleur) } : undefined);
// bandeau de couleur vive sous le nom : une part par valeur ; sur un fond d'un autre critère, un filet quand les deux couleurs sont proches
function CpBandeau({ C, haut }) {
  const B = C && C.bandeau; if (!B || !B.length) return null; const f = C.deux && C.fond.length ? C.fond[0].couleur : '';
  return <div className="cp-bandeau" style={{ height: haut || 7 }} data-cp-bandeau={B.map((x) => x.id).join(' ')}>{B.map((x) => { const filet = C.deux ? cpFilet(x.couleur, f) : ''; return <div key={x.id} style={{ backgroundColor: x.couleur, ...(filet ? { border: `1px solid ${filet}` } : {}) }} data-cp-filet={filet ? '' : undefined} />; })}</div>;
}
// légendes imprimées : une par critère employé, couleurs employées seulement ; pastille claire pour le fond, vive pour le bandeau
function CpLegende({ L, c }) {
  const G = (Array.isArray(L) ? L : [L]).filter(Boolean); if (!G.length || !c.legende) return null; const sep = <span translate="no">{LANGUE === 'fr' ? ' : ' : ': '}</span>;
  return G.map((l, i) => (<div key={l.role || i} className="cp-legende pdf-blk" style={i < G.length - 1 ? { marginBottom: 3 } : undefined} data-cp-legende={l.param || c.param} data-cp-legende-role={l.role || ''}>
    <b>{G.length > 1 ? <><span>{l.role === 'bandeau' ? 'Bandeau' : 'Fond'}</span><span translate="no"> — </span></> : null}<span>{l.titre}</span>{l.rev ? <span translate="no">{` ${l.rev}`}</span> : null}{sep}</b>
    {l.valeurs.map((v) => <span key={v.id} className="cp-leg" data-cp-leg={v.id}><span className="cp-pastille" style={{ backgroundColor: (l.role ? l.role !== 'bandeau' : c.etendue === 'fond') ? cpFond(v.couleur) : v.couleur, borderColor: v.couleur }} /><span>{v.label}</span></span>)}</div>));
}
// une couleur à régler : sélecteur, libellé, retour à la proposition
function CpLigne({ couleur, label, donnee, modifiee, peut, onChange, onRetour, cle }) {
  return (<div className="cp-ligne" data-cp-valeur={cle} data-cp-couleur={couleur || ''}>
    {peut ? <ColorInp value={couleur || '#d8d8d8'} onChange={onChange} label={label} /> : <span className="cp-pastille grande" style={{ backgroundColor: couleur || 'transparent' }} />}
    <span className="min-w-0 flex-1" translate={donnee ? 'no' : undefined}>{label}</span>{!couleur ? <span className="help">sans couleur</span> : null}
    {peut && modifiee ? <Btn size="sm" kind="ghost" onClick={onRetour} aria-label={`Revenir à la couleur proposée : ${label}`} data-cp-retour={cle}>↺</Btn> : null}</div>);
}
// couleurs d'un critère employé (fond, bandeau, ou les deux) : communes à toutes les impressions et à toute l'équipe
function CpGroupe({ dom, k, roles, produits, titre }) {
  const { db, act, uid } = useApp(); const [tout, setTout] = useState(false); const param = k.param;
  const peut = param === 'propre' ? LP_DOMAINES[lpDomaine(dom)].modules.some((x) => niveauModule(db, uid, x) === 'ecriture') : cpPeutRegler(db, uid);
  const employes = useMemo(() => new Set((produits || []).flatMap((p) => cpDe(db, dom, p, k)).map((x) => x.id)), [db, dom, produits, k.param, k.rev]); // eslint-disable-line
  const V = cpValeurs(dom, param); const vus = V.filter((x) => employes.has(x[0])); const reste = V.filter((x) => !employes.has(x[0])); const modif = V.some((x) => cpModifiee(db, dom, param, x[0]));
  const ligne = ([id, label]) => <CpLigne key={id} cle={id} label={label} peut={peut} couleur={cpCouleur(db, dom, param, id)} modifiee={cpModifiee(db, dom, param, id)} onChange={(h) => act((d) => cpCouleurSet(d, dom, param, id, h, uid))} onRetour={() => act((d) => cpCouleurSet(d, dom, param, id, '', uid))} />;
  const P = (produits || []).filter((p) => p.id && !p.sansFiche); const sans = P.filter((p) => !cpPropre(p)).length;
  return (<div data-cp-groupe={param} data-cp-groupe-role={roles.join(' ')}><div className="lbl mb-1"><span>Couleurs</span>{titre ? <><span translate="no"> — </span><span>{titre}</span><span translate="no"> </span>{roles.map((r) => <Chip key={r} className="ml-1">{(CP_ROLES.find((x) => x.id === r) || {}).label}</Chip>)}</> : null}</div>
    <p className="help mb-2">{param === 'propre' ? 'La couleur de chaque produit, par exemple celle de son bidon : elle est gardée sur sa fiche et reprise par toutes les impressions.' : peut ? 'Une couleur changée ici vaut pour toutes les impressions et pour toute l’équipe.' : 'Couleurs réglées pour toute l’équipe.'}</p>
    {param === 'propre' ? <><div className="cp-lignes">{P.map((p) => <CpLigne key={p.id} cle={p.id} donnee label={hygNomAffiche(p)} peut={peut} couleur={cpPropre(p)} modifiee={!!p.couleurFond} onChange={(h) => act((d) => cpProduitCouleurSet(d, dom, p.id, h))} onRetour={() => act((d) => cpProduitCouleurSet(d, dom, p.id, ''))} />)}</div>{sans ? <p className="help mt-1" data-cp-sans={sans}>{`${sans} produit(s) sans couleur : ils restent sur fond blanc.`}</p> : null}</>
      : <><div className="cp-lignes">{vus.map(ligne)}{tout ? reste.map(ligne) : null}</div>
        <div className="mt-2 flex flex-wrap gap-2">{reste.length ? <Btn size="sm" onClick={() => setTout(!tout)} aria-expanded={tout} data-cp-autres="">{tout ? 'Seulement les couleurs employées' : `Autres valeurs (${reste.length})`}</Btn> : null}
          {peut && modif ? <Btn size="sm" onClick={() => act((d) => cpCouleursOrigine(d, dom, param, uid), 'Couleurs proposées rétablies.')} data-cp-origine="">↺ Couleurs proposées</Btn> : null}</div></>}</div>);
}
/* bloc de réglage — dom : catalogue ; c, set : réglage de cette impression ; produits : ceux de l'impression (couleurs employées d'abord) */
function CpReglage({ dom, c, set, produits, params }) {
  const { db } = useApp(); const Q = hygQualifsExploitation(db); const O = params || cpParams(dom); const K = cpCriteres(c);
  const lib = (k) => (O.find((p) => p.id === k.param) || {}).label || '';
  const choisir = (role, v) => { const av = K[role]; set(cpReglageDe(c, { ...K, [role]: v ? { param: v, rev: v === 'rev' ? cpRev(db, av || {}) : '' } : null })); };
  const rev = (role, v) => set(cpReglageDe(c, { ...K, [role]: { ...K[role], rev: v } }));
  const choixRev = (role) => (K[role] && K[role].param === 'rev' && Q.length > 1 ? <div data-cp-rev={role}><Field label={role === 'fond' ? 'Revendication du fond' : 'Revendication du bandeau'}><SI plain value={cpRev(db, K[role])} onChange={(v) => rev(role, v)} options={Q.map((q) => ({ value: q, label: qLabel(q) }))} aria-label={role === 'fond' ? 'Revendication qui donne la couleur du fond' : 'Revendication qui donne la couleur du bandeau'} /></Field></div> : null);
  // couleurs à régler, groupées par critère employé : un même critère pour le fond et le bandeau n'est montré qu'une fois
  const cle = (k) => `${k.param}|${k.param === 'rev' ? cpRev(db, k) : ''}`; const G = [];
  CP_ROLES.forEach((r) => { const k = K[r.id]; if (!k || k.param === 'type') return; const g = G.find((x) => x.cle === cle(k)); if (g) g.roles.push(r.id); else G.push({ cle: cle(k), k, roles: [r.id] }); });
  const legende = [K.fond, K.bandeau].some((k) => k && k.param !== 'propre');
  return (<div className="space-y-3" data-cp-reglage={c.param} data-cp-selon-fond={K.fond ? K.fond.param : ''} data-cp-selon-bandeau={K.bandeau ? K.bandeau.param : ''}>
    <ImpChoix label="Fond des cases selon" nom="cp-fond" value={K.fond ? K.fond.param : ''} options={O} onChange={(v) => choisir('fond', v)} />{choixRev('fond')}
    <ImpChoix label="Bandeau sous le nom selon" nom="cp-bandeau" value={K.bandeau ? K.bandeau.param : ''} options={O} onChange={(v) => choisir('bandeau', v)} />{choixRev('bandeau')}
    {K.fond && K.bandeau ? <p className="help" data-cp-deux="">{cle(K.fond) === cle(K.bandeau) ? 'Le fond et le bandeau suivent le même critère : fond clair et bandeau vif de la même couleur.' : 'Deux critères : la couleur du fond et celle du bandeau se lisent séparément, chacune avec sa légende.'}</p> : null}
    {legende ? <div data-cp-legende-case=""><Check checked={c.legende} onChange={(v) => set({ ...c, legende: v })} label="Imprimer la légende des couleurs" /></div> : null}
    {G.map((g) => <CpGroupe key={g.cle} dom={dom} k={g.k} roles={g.roles} produits={produits} titre={G.length > 1 || g.roles.length > 1 ? `${lib(g.k)}` : ''} />)}
  </div>);
}
// résumé de la rubrique repliée : les deux choix
function CpResume({ dom, c, params }) {
  const O = params || cpParams(dom); const K = cpCriteres(c); const lib = (k) => (O.find((p) => p.id === k.param) || {}).label || ''; const sep = <span translate="no">{LANGUE === 'fr' ? ' : ' : ': '}</span>;
  if (!K.fond && !K.bandeau) return <span>Aucune couleur</span>;
  return <span data-cp-resume="">{K.fond ? <><span>Fond</span>{sep}<span>{lib(K.fond)}</span></> : null}{K.fond && K.bandeau ? <span translate="no"> · </span> : null}{K.bandeau ? <><span>Bandeau</span>{sep}<span>{lib(K.bandeau)}</span></> : null}</span>;
}
// rubrique repliable commune aux fenêtres d'impression
const CpSec = ({ dom, c, set, produits }) => <LpSec id="couleurs" titre="🎨 Couleurs des produits" resume={<CpResume dom={dom} c={c} />}><CpReglage dom={dom} c={c} set={set} produits={produits} /></LpSec>;
// champ de la fiche d'un produit
function CpChampProduit({ f, set }) {
  const mot = cpCouleurMot(f.couleur); const h = impHex(f.couleurFond);
  return (<Group label="Couleur sur les impressions" help={h ? 'Fond ou bandeau des listes, des fiches de sécurité et du plan de nettoyage.' : mot ? 'Reconnue d’après « Couleur du produit ».' : 'Facultative : par exemple celle du bidon.'}>
    <div className="flex items-center gap-2" data-cp-champ={h || ''}><ColorInp value={h || mot || '#d8d8d8'} onChange={(v) => set('couleurFond', v)} label="Couleur sur les impressions" />{h ? <Btn size="sm" onClick={() => set('couleurFond', '')} data-cp-champ-retirer="">Retirer</Btn> : <span className="help">{mot ? 'proposée' : 'sans couleur'}</span>}</div></Group>);
}
// réglage des fiches de sécurité, retenu sur l'appareil (avec le dernier modèle de liste)
// 0.202.0-alpha.1 : le second critère est aussi gardé à côté (fichesBandeau), pour une version antérieure qui réécrit le réglage
const cpFichesLire = (dom) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; return cpReglageNorm(dom, (x.fiches || {})[dom], (x.fichesBandeau || {})[dom]); } catch (e) { return cpReglageNorm(dom, null); } };
const cpFichesEcrire = (dom, c) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; localStorage.setItem(LP_PREF_CLE, JSON.stringify({ ...x, fiches: { ...(x.fiches || {}), [dom]: c }, fichesBandeau: { ...(x.fichesBandeau || {}), [dom]: cpCopie(c) } })); } catch (e) { /* choix non gardé */ } };
