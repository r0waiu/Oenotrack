/* ============ REGISTRES — IMPRESSION, PDF ET MENTIONS (0.187.0-alpha.1) ============
   Lot 1 de l'audit (T05, T06, T08, T17) : tout registre et le bilan matière s'impriment ou s'enregistrent en PDF avec une page de garde
   courte (société et identifiants, registre, période, site, date d'édition), leurs totaux, des pages numérotées, la place des signatures
   si on la demande, et la phrase qui dit ce qu'Œnotrack n'est pas. Moteur : 25f-registres.js. */

// cellule d'un registre à l'écran et sur le papier : date française jamais coupée, virgule décimale
function regCelluleVue(v, titre) {
  const t = regCellule(v, titre); if (typeof v === 'number') return <span className="reg-n">{t}</span>;
  return REG_DATE_FR_RE.test(t) || REG_CODE_RE.test(t) ? <span className="reg-d">{t}</span> : t;
}
const regTaille = (n) => (n <= 8 ? 'reg-t1' : n <= 12 ? 'reg-t2' : n <= 16 ? 'reg-t3' : 'reg-t4');
// tableau d'un registre à imprimer : colonnes sans valeur non imprimées (et dites), titres repris en haut de chaque page, totaux en fin de tableau
/* 0.199.0-alpha.1 (audit n° 2, I-11) : largeur minimale d'une colonne = son mot le plus long (en caractères), tant que la feuille le permet ;
   les registres de plus de seize colonnes coupaient « Conventionnel » en deux alors que d'autres colonnes restaient larges */
const REG_CARS = 190;
function regLargeurs(titres, lignes, ix) {
  const mot = (v) => String(v === null || v === undefined ? '' : v).split(/[\s/·,;-]+/).reduce((m, x) => Math.max(m, x.length), 0);
  const W = ix.map((j) => Math.max(3, mot(titres[j]), ...lignes.slice(0, 400).map((r) => (typeof r[j] === 'number' ? mot(regCellule(r[j], titres[j])) : mot(r[j])))));
  let cap = 18; while (cap > 6 && sum(W, (w) => Math.min(w, cap)) > REG_CARS) cap -= 1;
  return sum(W, (w) => Math.min(w, cap)) > REG_CARS ? null : W.map((w) => Math.min(w, cap));
}
function RegTableau({ id, titres, lignes, totaux, vide, tout }) {
  if (!lignes.length) return <div className="muted">{vide || 'Aucune ligne pour cette période.'}</div>;
  const U = tout ? { ix: titres.map((h, j) => j), vides: [] } : regColonnesUtiles(titres, lignes); const T = totaux || []; const num0 = U.ix.map((j) => lignes.some((r) => typeof r[j] === 'number'));
  const larg = U.ix.length > 16 ? regLargeurs(titres, lignes, U.ix) : null;
  return (<><table className={cx('reg-table', regTaille(U.ix.length))} data-tete-repetee="" data-reg-table={id || ''}><thead><tr>{U.ix.map((j, k) => <th key={j} className={num0[k] ? 'reg-n' : undefined} style={larg ? { minWidth: `${larg[k]}ch` } : undefined}>{titres[j]}</th>)}</tr></thead>
    <tbody>{lignes.map((r, i) => <tr key={i}>{U.ix.map((j, k) => <td key={j} className={num0[k] ? 'reg-n' : undefined}>{regCelluleVue(r[j], titres[j])}</td>)}</tr>)}
      {T.map((x, i) => <tr key={`t${i}`} className="reg-total" data-reg-total="">{U.ix.map((j, k) => <td key={j} className={num0[k] ? 'reg-n' : undefined}>{k === 0 ? <b>{x.label}</b> : x.cells[j] === '' ? '' : <b>{regCellule(x.cells[j], titres[j])}</b>}</td>)}</tr>)}</tbody></table>
    {U.campagne ? <p className="muted reg-vides"><span>Campagne de toutes les lignes :</span> <span translate="no">{U.campagne}</span></p> : null}
    {U.vides.length ? <p className="muted reg-vides"><span>Colonnes sans aucune valeur, laissées de côté :</span> <span>{U.vides.map((h, i) => <React.Fragment key={h}>{i ? ', ' : ''}<span>{h}</span></React.Fragment>)}</span></p> : null}</>);
}
function RegGarde({ mentions, titre, noir, seule, exp }) {
  return (<div data-reg-garde=""><ReportHead title={titre} sub={exp ? 'Registre expérimental' : 'Registre'} noir={noir} /><table className="reg-garde"><tbody>{mentions.map(([k, v]) => <tr key={k}><th>{k}</th><td>{k === 'Période' ? <span>{v}</span> : <span translate={k === 'Édité le' || k === 'Registre' ? undefined : 'no'}>{v}</span>}</td></tr>)}</tbody></table>
    <p className="muted reg-mention" data-reg-mention=""><span>{REG_MENTION}</span>{exp ? <b data-reg-mention-exp=""> <span>{REG_MENTION_EXP}</span></b> : null}</p>{seule ? <div className="pdf-break reg-saut" /> : null}</div>);
}
const RegSignatures = () => <table className="reg-signatures" data-reg-signatures=""><thead><tr><th>Établi par</th><th>Vérifié par</th></tr></thead><tbody><tr><td><span>Nom, date et signature</span></td><td><span>Nom, date et signature</span></td></tr></tbody></table>;
// aperçu puis impression d'un registre ou du bilan ; tables : [{ id, titre?, titres, lignes, totaux?, tout? }]
function RegistreFeuille({ nom, titre, mentions, tables, onClose }) {
  const exp = tables.some((t) => regExperimental(t.id)); // 0.187.0-alpha.1 : bandeau, filigrane et mention
  const ref = useRef(null); const boite = useRef(null); const [sign, setSign] = useState(false); const [garde, setGarde] = useState(false);
  const mp = useMiseEnPage('listes', ref, boite, `${nom}|${sign}|${garde}`, 'paysage', titre); const out = useReportOutput(ref, exp ? `registre-${nom}-EXPERIMENTAL` : `registre-${nom}`, { orientation: 'paysage', numeros: true, ...mp.sortie });
  return (<Sheet wide title={titre} sub="Aperçu à imprimer ou à enregistrer en PDF" onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
    {exp ? <DocExpBandeau id={REG_EXP_ID} /> : null}
    <div className="no-print mb-3 flex flex-wrap gap-x-5 gap-y-1"><span data-reg-opt="signatures"><Check checked={sign} onChange={setSign} label="Place pour les signatures" /></span><span data-reg-opt="garde"><Check checked={garde} onChange={setGarde} label="Page de garde sur une feuille à part" /></span></div>
    <MiseEnPagePanneau mp={mp} />
    <div className="fiche-scroll" ref={boite}><MiseEnPageApercu mp={mp}><div ref={ref} className={cx('report', ...mp.classes)} style={mp.style} data-reg-impression={nom}>
      {exp ? <DocExpFiligrane id={REG_EXP_ID} /> : null}<RegGarde mentions={mentions} titre={titre} noir={mp.noir} seule={garde} exp={exp} />
      {tables.map((t, i) => <div key={i}>{t.titre ? <h3>{t.titre}</h3> : null}<RegTableau id={t.id} titres={t.titres} lignes={t.lignes} totaux={t.totaux} tout={t.tout} /></div>)}
      {sign ? <RegSignatures /> : null}
    </div></MiseEnPageApercu></div>
  </Sheet>);
}
// lignes de mentions en tête d'un classeur (et, sur demande, en fin d'un fichier CSV) ; totaux en fin de tableau
const regMentionsLignes = (mentions, exp) => [...mentions.map(([k, v]) => [k, v]), ['', REG_MENTION], ...(exp ? [['', REG_MENTION_EXP]] : [])];
const regTotauxLignes = (T) => T.map((x) => x.cells.map((c, j) => (j === 0 ? x.label : c)));

// bilan matière à imprimer : vin, raisins, flacons, liqueurs
function bilanTables(db, c, B) {
  const V = bilanRows(db, B).map((r) => [r.label, r2(r.v / 100)]); const BL = liqBilan(db, c);
  const F = [['Sur lattes à l’ouverture', B.bout.ouv], ['+ Reprises', B.bout.reprises], ['+ Tirés', B.bout.tirees], ['− Dégorgés', B.bout.degorgees], ['− Autres sorties', B.bout.autres], ['+ Excédents d’inventaire', B.bout.excedents], ['Sur lattes en clôture', B.bout.fin]];
  const G = [['Raisin reçu', B.kgRecus, 'kg'], ...Object.keys(B.kgByCep).map((k) => [`· ${lbl(db, 'cepages', k)}`, r2(B.kgByCep[k]), 'kg']), ['Raisin pressé', B.kgPresses, 'kg'], ['Moût obtenu', r2(B.lMout / 100), 'hL']];
  const Lq = LIQ_PTYPES.filter((t) => liqBilanUtile(BL.types[t])).flatMap((t) => liqBilanLignes().map((l) => [PREP_TYPES[t] || t, l.label, l.kg ? r2(liqBilanValeur(BL.types[t], l.id)) : r2(liqBilanValeur(BL.types[t], l.id) / 100), l.kg ? 'kg' : 'hL']));
  return [{ id: 'bilan-vin', titre: 'Vin (hectolitres)', titres: ['Poste', 'Volume (hL)'], lignes: V, tout: true }, { id: 'bilan-raisin', titre: 'Raisin et pressurage', titres: ['Poste', 'Quantité', 'Unité'], lignes: G, tout: true }, { id: 'bilan-flacons', titre: 'Flacons sur lattes', titres: ['Poste', 'Flacons'], lignes: F, tout: true }, ...(Lq.length ? [{ id: 'bilan-liqueurs', titre: 'Liqueurs (hors bilan du vin)', titres: ['Type de liqueur', 'Poste', 'Valeur', 'Unité'], lignes: Lq, tout: true }] : [])];
}
