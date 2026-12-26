/* ============ FORMULAIRES D'OPÉRATION : champs réglables et champs personnalisés (0.16.0-alpha.1) ============
   Réglages : Paramètres › Opérations › Formulaire (moteur : 14-formulaires.js). */
const FormCfgCtx = React.createContext(null); // { cfg, type, tout }
// 0.203.0-alpha.1 (L6b-09) : la saisie est refusée à cause d'un champ masqué du formulaire → tous les champs sont affichés
function useMontreMasques(cfg, type, setTout) {
  useEffect(() => {
    const voir = (e) => { const k = String((e && e.detail) || ''); if (k && champEffectif(cfg, type, k).vis === 'masque') setTout(true); };
    window.addEventListener('oenotrack-champ-refuse', voir); return () => window.removeEventListener('oenotrack-champ-refuse', voir);
  }, [cfg, type]); // eslint-disable-line react-hooks/exhaustive-deps
}
const CfReq = () => <span className="cf-req" title="Obligatoire" aria-label="obligatoire"> *</span>;
// champ standard : affiché, replié (cliquer pour l'ouvrir) ou masqué ; libellé, aide et caractère obligatoire réglables
// 0.48.0-alpha.1 : data-champ = k (erreur de validation affichée sous le champ) ; replieTel = nombre d'éléments d'une section facultative
// (intrants, équipements, documents) : au téléphone, elle est repliée tant qu'elle est vide, avec ce compteur
// 0.115.0-alpha.1 : compte = nombre d'éléments choisis d'un bloc replié (« Équipements utilisés (2) ») : ouvert d'office s'il y en a
/* ---------- 0.201.0-alpha.1 : un seul bloc « Plus de champs (n) » par formulaire ----------
   Les champs repliés (réglage du formulaire, repli d'origine, niveau « Essentiel » : 14e) et les champs ajoutés repliés sont réunis dans un
   seul bloc, ouvert d'office dès que l'un d'eux est rempli. Le formulaire crée la zone (useChampsPlus), la met dans son contexte (plus,
   rempli) et place <ChampsPlusBloc /> ; chaque champ replié s'y inscrit et s'y dessine (portail). Sans zone (lignes d'une entrée de
   moûts, pesée) : replié sur place, comme avant. */
let CP_PLUS_SEQ = 0;
function useChampsPlus() {
  const [cible, setCible] = useState(null); const [ins, setIns] = useState({}); const [aPlat, setAPlat] = useState(false);
  const inscrire = useCallback((cle, n, r, perso) => {
    setIns((m) => ({ ...m, [cle]: { n, r, perso: !!perso } }));
    return () => setIns((m) => { if (!(cle in m)) return m; const x = { ...m }; delete x[cle]; return x; });
  }, []);
  return useMemo(() => ({ cible, setCible, inscrire, ins, aPlat, setAPlat }), [cible, ins, aPlat, inscrire]);
}
// un champ (ou un groupe de champs ajoutés) s'inscrit dans le bloc : n champs, dont r remplis
function useChampPlusInscrit(plus, cle, n, r, perso) {
  const ins = plus ? plus.inscrire : null;
  useEffect(() => (ins && n ? ins(cle, n, r, perso) : undefined), [ins, cle, n, r, perso]);
}
const champPlusPortail = (plus, x) => (plus.cible && typeof ReactDOM !== 'undefined' && ReactDOM.createPortal ? ReactDOM.createPortal(x, plus.cible) : null);
function ChampsPlusBloc() {
  const c = useContext(FormCfgCtx); const p = c && c.plus; const I = (p && p.ins) || {}; const K = Object.keys(I);
  const n = sum(K, (k) => I[k].n); const nR = sum(K, (k) => I[k].r); const nPerso = sum(K.filter((k) => I[k].perso), (k) => I[k].n);
  const [ouvert, setOuvert] = useState(false); const vu = useRef(0);
  // un champ rangé vient d'être rempli (valeur d'une opération corrigée, valeur par défaut, plan de vinification, lecture par l'IA) : bloc ouvert
  useEffect(() => { if (nR > vu.current) setOuvert(true); vu.current = nR; }, [nR]);
  if (!p) return null;
  const essentiel = !!(c.cfg && (c.cfg.allege || []).length);
  if (p.aPlat) return n ? <div className="cf-plus-aplat" data-champs-plus-aplat={n}><button type="button" className="linkish" onClick={() => p.setAPlat(false)}>▸ Ranger les champs peu utilisés</button></div> : null;
  return (<details className="cf-replie cf-plus" hidden={!n} open={ouvert} onToggle={(ev) => setOuvert(ev.currentTarget.open)} data-champs-plus={n} data-champs-plus-remplis={nR} data-champs-replies={nPerso || undefined} data-champs-essentiel={essentiel ? 'oui' : undefined}>
    <summary>{`Plus de champs (${n})`}{nR ? <span className="cp-replies-n">{` — dont ${nR} rempli(s)`}</span> : null}</summary>
    <div className="cf-plus-corps mt-2" ref={p.setCible} />
    <div className="cf-plus-pied help">{essentiel ? <span data-champs-plus-aide="">Niveau « Essentiel » : les champs peu utilisés sont rangés ici. </span> : null}<button type="button" className="linkish" onClick={() => p.setAPlat(true)} data-champs-plus-tout="" title="Pour cette saisie seulement">Remettre ces champs à leur place</button></div>
  </details>);
}
// champ hors réglage (heure d'une opération du journal) rangé avec les autres au niveau « Essentiel »
function CFLibre({ k, rempli, children }) {
  const c = useContext(FormCfgCtx); const plus = c && c.plus && !c.tout && ((c.cfg && c.cfg.allege) || []).includes(k) ? c.plus : null;
  useChampPlusInscrit(plus, k, 1, rempli ? 1 : 0, false);
  if (!plus || plus.aPlat) return children;
  return champPlusPortail(plus, <div className="cf-plus-champ plein" data-cf-replie={k} style={{ order: -1 }}>{children}</div>);
}
function CF({ k, label, help, children, group, bare, className, replieTel, compte }) {
  const c = useContext(FormCfgCtx); const tel = useTel();
  const e = c ? champEffectif(c.cfg, c.type, k) : { vis: 'visible' };
  // masqué, ou condition d'affichage non remplie (0.116.0-alpha.1)
  const cache = (e.vis === 'masque' && !(c && c.tout)) || !!(c && c.etat && !c.tout && !c.etat.actif(k));
  const replie = !cache && e.vis === 'replie' && !(c && c.tout); const plus = replie && c && c.plus ? c.plus : null; const nb = compte != null ? compte : replieTel;
  const rempli = !!(plus && (nb > 0 || (c.rempli && c.rempli(k))));
  // champ rangé qui n'affiche rien pour l'instant (stade du vin tant qu'aucune cuve n'est choisie) : ni compté ni dessiné
  const boite = useRef(null); const [creux, setCreux] = useState(false);
  useEffect(() => { const el = boite.current; const v = !!el && !el.textContent.trim() && !el.querySelector('input,select,textarea,button'); if (v !== creux) setCreux(v); });
  useChampPlusInscrit(plus, k, creux ? 0 : 1, rempli ? 1 : 0, false);
  if (cache) return null;
  const lab = <>{e.libelle || label}{e.obligatoire ? <CfReq /> : null}{e.vis === 'masque' ? <span className="cf-masque"> · masqué</span> : null}</>;
  const h = e.aide || help;
  // bloc dont le libellé est intérieur (équipements, intrants…) : la mention « obligatoire » et l'aide réglée s'affichent dessous
  const inner = bare ? <div className="min-w-0 cf-bare" data-champ={k}>{(e.obligatoire && k !== 'operateurs') || (e.aide && k !== 'operateurs') ? <div className="min-w-0">{children}<div className="help">{e.obligatoire && k !== 'operateurs' ? <span className="cf-req">* obligatoire</span> : null}{e.obligatoire && e.aide ? ' · ' : ''}{e.aide || ''}</div></div> : children}</div>
    : group ? <Group label={lab} help={h} className={className} champ={k}>{children}</Group> : <Field label={lab} help={h} className={className} champ={k}>{children}</Field>;
  // 0.201.0-alpha.1 : champ replié → dans le bloc « Plus de champs » du formulaire (à sa place si « Remettre ces champs à leur place »)
  if (plus && !plus.aPlat) return champPlusPortail(plus, <div ref={boite} hidden={creux || undefined} className={cx('cf-plus-champ', (bare || group) && 'plein')} data-cf-replie={k} data-cf-allege={e.allege ? '' : undefined} data-cf-compte={compte != null ? compte : undefined} style={{ order: champsStd(c.type).findIndex((x) => x.k === k) }}>{inner}</div>);
  if (replie && !plus) return <details className={cx('cf-replie', className)} data-champ={k} open={compte > 0 ? true : undefined} data-cf-compte={compte != null ? compte : undefined}><summary>{compte != null ? `${e.libelle || label} (${compte})` : (e.libelle || label)}{e.obligatoire ? ' *' : ''}</summary><div className="mt-2">{inner}</div></details>;
  if (tel && replieTel != null && !e.obligatoire) return <CfTelReplie k={k} label={e.libelle || label} n={replieTel}>{inner}</CfTelReplie>;
  return inner;
}
// section facultative au téléphone : repliée si elle est vide, son compteur dans le titre (« Équipements utilisés (0) »)
function CfTelReplie({ k, label, n, children }) {
  const [o, setO] = useState(n > 0);
  return <details className="cf-tel-replie" open={o} onToggle={(ev) => setO(ev.currentTarget.open)} data-cf-tel={k}><summary><span>{label}</span><span className="cf-tel-n"> ({n})</span></summary><div className="mt-2">{children}</div></details>;
}
const cfVisible = (c, k) => !c || c.tout || (champEffectif(c.cfg, c.type, k).vis !== 'masque' && (!c.etat || c.etat.actif(k)));

// champs personnalisés d'un formulaire (début ou fin)
// 0.96.0-alpha.1 : champs repliés (d.replie) rangés dans « Plus de champs (n) » (0.201 : avant « Plus de relevés »), ouvert dès que l'un d'eux est rempli ; durée avec son unité ;
// planifier : la date qui propose une opération à réaliser montre sa case (nouvelle opération, module « À réaliser » affiché)
function ChampsPerso({ defs: defs0, tous, f, upd, type, planifier }) {
  const cx0 = useContext(FormCfgCtx); const defs = cx0 && cx0.etat && !cx0.tout ? defs0.filter((d) => cx0.etat.actif(`perso:${d.id}`)) : defs0; // 0.116.0-alpha.1 : conditions
  const v = f.champs || {}; const set = (id, x) => upd({ champs: { ...(f.champs || {}), [id]: x } });
  const [ouvert, setOuvert] = useState(() => persoReplieRempli(defs, v));
  const calc = champsNumeriques(tous, v, formuleVarsStd(type, f));
  const vis = persoVisibles(defs); const rep = persoReplies(defs); const nRemplis = rep.filter((d) => !cpVide(d, d.type === 'calcul' ? calc[d.id] : v[d.id])).length;
  // 0.201.0-alpha.1 : avec une zone « Plus de champs », les champs repliés la rejoignent (un seul bloc par formulaire)
  const plus = cx0 && cx0.plus ? cx0.plus : null; const idR = useRef(''); if (!idR.current) { CP_PLUS_SEQ += 1; idR.current = `perso:${CP_PLUS_SEQ}`; }
  useChampPlusInscrit(plus, idR.current, rep.length, nRemplis, true);
  if (!defs.length) return null;
  const un = (d) => <ChampPerso key={d.id} d={d} v={v[d.id]} calc={calc[d.id]} onChange={(x) => set(d.id, x)} fv={v} setK={set} planifier={planifier} />;
  const aPlat = !!(plus && plus.aPlat);
  return (<>
    {vis.length || (aPlat && rep.length) ? <div className="cp-grille" data-champs-perso="">{vis.map(un)}{aPlat ? rep.map(un) : null}</div> : null}
    {rep.length && plus && !aPlat ? champPlusPortail(plus, <div className="cp-grille cf-plus-perso plein" data-champs-perso="replies" style={{ order: 1000 }}>{rep.map(un)}</div>) : null}
    {rep.length && !plus ? <details className="cf-replie cp-replies" open={ouvert} onToggle={(ev) => setOuvert(ev.currentTarget.open)} data-champs-replies={rep.length}>
      <summary>{`Plus de champs (${rep.length})`}{nRemplis ? <span className="cp-replies-n">{` — dont ${nRemplis} rempli(s)`}</span> : null}</summary>
      <div className="cp-grille mt-2" data-champs-perso="replies">{rep.map(un)}</div>
    </details> : null}
  </>);
}
function ChampPerso({ d, v, calc, onChange, fv, setK, planifier }) {
  const { db } = useApp();
  const lab = <>{d.label}{d.unite && d.type === 'nombre' ? ` (${d.unite})` : ''}{d.obligatoire ? <CfReq /> : null}</>;
  const borne = d.type === 'nombre' && (hasNum(d.min) || hasNum(d.max)) ? `${hasNum(d.min) ? `min ${fmt(d.min)}` : ''}${hasNum(d.min) && hasNum(d.max) ? ' · ' : ''}${hasNum(d.max) ? `max ${fmt(d.max)}` : ''}` : '';
  const hors = d.type === 'nombre' && hasNum(v) && ((hasNum(d.min) && num(v) < num(d.min)) || (hasNum(d.max) && num(v) > num(d.max)));
  const aide = [d.aide, borne, d.type === 'calcul' ? `= ${d.formule}` : ''].filter(Boolean).join(' · ') || undefined;
  const plein = ['texteLong', 'multi', 'equip'].includes(d.type) || (d.type === 'date' && !!planifier && !!d.planifier); // 0.96.0-alpha.1 : la date qui propose de planifier prend la ligne (case et aide lisibles)
  const box = (x) => <div className={cx('cp-champ', plein && 'plein', hors && 'hors')} data-champ-perso={d.id}>{x}</div>;
  switch (d.type) {
    case 'texteLong': return box(<Field label={lab} help={aide}><TA value={v || ''} onChange={onChange} rows={3} aria-label={d.label} /></Field>);
    case 'nombre': return box(<Field label={lab} help={hors ? `Hors limites (${borne})` : aide}><NI value={v ?? ''} onChange={onChange} aria-label={d.label} /></Field>);
    case 'calcul': return box(<Group label={lab} help={aide}><div className="cp-calc num" aria-label={d.label} data-calcul={d.id}>{calc != null ? `${fmtChamp(calc, d.dec)}${d.unite ? ` ${d.unite}` : ''}` : '—'}</div></Group>);
    case 'duree': { const U = dureeUnites(d); const u = dureeUnite(d, (fv || {})[cpCleUnite(d.id)]);
      return box(<Field label={lab} help={aide}><div className="cp-duree"><NI value={v ?? ''} onChange={onChange} aria-label={d.label} />
        {U.length > 1 ? <ListeSelect className="inp" value={u} onChange={(e) => setK && setK(cpCleUnite(d.id), e.target.value)} aria-label={`Unité : ${d.label}`} data-duree-unite={d.id}>{U.map((x) => <option key={x} value={x}>{(DUREE_UNITES.find((y) => y[0] === x) || [x, x])[1]}</option>)}</ListeSelect> : <span className="text-sm text-ink2">{(DUREE_UNITES.find((y) => y[0] === u) || [u, u])[1]}</span>}</div></Field>); }
    case 'date': { const cat = planifier && d.planifier ? opDef(db, d.planifier) : null; const coche = !!cat && isoOK(v) && (fv || {})[cpClePlan(d.id)] !== false;
      return box(<Field label={lab} help={aide}><DI value={v || ''} onChange={onChange} aria-label={d.label} />
        {cat && isoOK(v) ? <div className="mt-1" data-planifier={d.id}><Check checked={coche} onChange={(x) => setK && setK(cpClePlan(d.id), !!x)} label={`📋 Planifier « ${cat.label} » à cette date`} /><div className="help">{coche ? 'L’opération sera ajoutée à la liste « À réaliser » quand vous validerez.' : 'Rien ne sera planifié.'}</div></div> : null}</Field>); }
    case 'heure': return box(<Field label={lab} help={aide}><input className="inp" type="time" value={v || ''} onChange={(e) => onChange(e.target.value)} aria-label={d.label} /></Field>);
    case 'ouinon': return box(<Group label={<span className="sr-only">{d.label}</span>} help={aide}><div className="pt-1"><Check checked={v === true} onChange={(x) => onChange(!!x)} label={<>{d.label}{d.obligatoire ? <CfReq /> : null}</>} /></div></Group>);
    case 'liste': return box(<Field label={lab} help={aide}><ListeSelect className="inp" value={v || ''} onChange={(e) => onChange(e.target.value)} aria-label={d.label}><option value="">—</option>{(d.options || []).map((o) => <option key={o} value={o}>{o}</option>)}{v && !(d.options || []).includes(v) ? <option value={v}>{v}</option> : null}</ListeSelect></Field>);
    case 'equip': return box(<Group label={lab} help={aide}><CpEquipChoix d={d} value={v} onChange={onChange} /></Group>); // 0.172.0-alpha.1
    case 'multi': { const L = Array.isArray(v) ? v : []; return box(<Group label={lab} help={aide}><div className="flex flex-wrap gap-1.5" role="group" aria-label={d.label}>{(d.options || []).map((o) => <button key={o} type="button" className={cx('opr-tog', L.includes(o) && 'on')} aria-pressed={L.includes(o)} onClick={() => onChange(L.includes(o) ? L.filter((x) => x !== o) : [...L, o])}>{o}</button>)}</div></Group>); }
    default: return box(<Field label={lab} help={aide}><div className="flex items-center gap-2"><TI value={v || ''} onChange={onChange} aria-label={d.label} />{d.unite ? <span className="text-sm text-ink2">{d.unite}</span> : null}</div></Field>);
  }
}
