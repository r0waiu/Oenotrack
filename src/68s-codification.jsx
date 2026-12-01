/* ============ PARAMÈTRES › CODIFICATION DES LOTS (0.41.0-alpha.1 ; 0.59.0-alpha.1 : refonte validée ; 0.61.0-alpha.3 : barre latérale des stades, modèles des chaînes types) ============
   Vue d'ensemble des stades (chaîne marc → … → expédition, règle en vigueur et code d'exemple de chacun) ; pour un stade : versions datées,
   puis création par l'assistant (questions simples), un modèle de départ ou à la main, et l'atelier visuel : code d'exemple en segments
   colorés (un par élément, cliquable, glisser-déposer ; flèches pour le clavier et le téléphone), palette des éléments, réglages de
   l'élément choisi (mise en forme et condition repliées), diagramme des conditions (si… alors… sinon, élément « Selon… » à cas),
   règle en clair, aperçu sur de vrais lots ; tables de correspondance créées sur place ; export et import (JSON). Moteur : 16u, 16ub. */

const CODIF_ENCODAGES = [{ value: 'chiffres', label: 'Chiffres' }, { value: 'champenois', label: 'Code champenois (C-H-A-M-P-E-N-O-I-S)' }, { value: 'lettres', label: 'Lettres (1 = A, 2 = B…)' }, { value: 'table', label: 'Table de correspondance' }];
const codifNomBrique = (b, i) => String(b.nom || '').trim() || `${b.type}${i + 1}`;
// teinte (hsl) et icône de chaque type d'élément ; aide de la palette
const CODIF_TEINTES = { texte: 215, sep: 0, date: 150, millesime: 330, compteur: 35, variable: 270, choix: 190, herite: 95, selon: 55 };
const CODIF_ICONES = { texte: '🔤', sep: '➖', date: '📅', millesime: '🍇', compteur: '🔢', variable: '🏷', choix: '☑', herite: '↩', selon: '🔀' };
const CODIF_BRIQUES_AIDE = {
  texte: 'Lettres fixes (ex. L, T, MB).', sep: 'Tiret, barre, point… entre deux parties.', date: 'Année, mois, jour, semaine, heure — en chiffres, code champenois ou lettres.',
  millesime: 'Le ou les millésimes du vin (NV sans millésime).', compteur: 'Numéro suivant, remis à zéro chaque année, vendange, mois…', variable: 'Cépage, cru, partenaire, couleur, cuve…',
  choix: 'Valeur choisie à la saisie dans une table (cuvée, marque…).', herite: 'Tout ou partie du code de l’étape précédente.', selon: 'Écrire autre chose selon une condition : si… sinon si… sinon.',
};
const codifFond = (type, fort) => (CODIF_TEINTES[type] == null ? undefined : `hsl(${CODIF_TEINTES[type]} 70% 50% / ${fort ? 0.24 : 0.12})`);
// conservé pour les autres écrans (ancien nom) : résumé d'un élément
const codifBriqueTexte = (db, b) => codifBriqueResume(db, b);
const codifBriqueNeuve = (type) => (type === 'selon' ? codifSelonNeuf() : { type, ...(type === 'texte' ? { valeur: 'L' } : type === 'sep' ? { valeur: '-' } : type === 'date' ? { champ: 'annee', chiffres: 2, encodage: 'chiffres' } : type === 'millesime' ? { chiffres: 2, sep: '/', nv: 'NV' } : type === 'compteur' ? { chiffres: 2, alphabet: 'num', raz: 'annee', depart: 1, pas: 1 } : type === 'variable' ? { variable: 'cepage', rendu: 'court' } : type === 'herite' ? { mode: 'tout' } : {}) });
// traduction des résumés du moteur (modèles « {a} sur {b} chiffre(s) »…)
function useCodifT() { const lg = useLangue(); return useCallback((m, v) => codifT0(lg !== 'fr' ? traduire(m, lg) : m, v), [lg]); }
// accès aux tables depuis un élément (onglet « Tables de correspondance »)
const CodifNav = createContext({ allerTables: null });

/* ---------- champs communs ---------- */
// donnée du lot, classée par thème ; choix des tables libres et parties nommées pour une condition
function CodifVarSelect({ db, value, onChange, condition, autres, toujours, ...p }) {
  const G = codifVarsGroupees(); const libres = condition ? codifTables(db).filter((t) => t.source === 'libre') : [];
  return (<select className="inp" value={value || ''} onChange={(e) => onChange(e.target.value)} {...p}>
    {toujours ? <option value="">Toujours</option> : null}
    {G.map((g) => <optgroup key={g.id} label={g.label}>{g.vars.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>)}
    {libres.length ? <optgroup label="Choix faits à la saisie">{libres.map((t) => <option key={t.id} value={`choix:${t.id}`} translate="no">{t.nom}</option>)}</optgroup> : null}
    {(autres || []).length ? <optgroup label="Parties du code">{autres.map((n) => <option key={n} value={`partie:${n}`} translate="no">{n}</option>)}</optgroup> : null}
  </select>);
}
// valeurs proposées pour une condition : éléments de la liste (ou lignes de la table), sinon saisie libre
function codifValeursProposees(db, variable) {
  const v = String(variable || '');
  if (v.startsWith('choix:')) { const t = codifTable(db, v.slice(6)); return t ? (t.lignes || []).map((l) => ({ value: l.cle || l.id, label: l.libelle || l.cle })) : []; }
  const def = CODIF_VARS.find((x) => x.id === v); return def && def.liste ? codifElementsListe(db, v).map((e) => ({ value: e.cle, label: e.libelle })) : [];
}
function CodifCondEditeur({ db, si, set, autres, toujours, label = 'Seulement si' }) {
  si = si || {}; const P = codifValeursProposees(db, si.variable); const multi = ['parmi', 'horsDe'].includes(si.test); const L = codifValeursDe(si);
  const tests = CODIF_TESTS.filter((x) => x.id !== 'changeParent' || !String(si.variable || '').startsWith('choix:'));
  return (<div className="grid gap-2" data-codif-condition="">
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Field label={label}><CodifVarSelect db={db} value={si.variable || ''} onChange={(v) => set(v ? { test: 'egal', valeur: '', ...si, variable: v, valeurs: undefined } : undefined)} condition autres={autres} toujours={toujours} aria-label="Condition" /></Field>
      {si.variable ? <Field label="Condition"><SI plain value={si.test || 'rempli'} onChange={(v) => set({ ...si, test: v })} options={tests.map((x) => ({ value: x.id, label: x.label }))} aria-label="Test de la condition" /></Field> : null}
      {si.variable && ['egal', 'different'].includes(si.test) ? <Field label="Valeur">{P.length ? <select className="inp" value={P.some((x) => x.value === si.valeur) ? si.valeur : ''} onChange={(e) => set({ ...si, valeur: e.target.value })} aria-label="Valeur de la condition"><option value="">—</option>{P.map((x) => <option key={x.value} value={x.value} translate="no">{x.label}</option>)}</select>
        : <TI value={si.valeur || ''} onChange={(v) => set({ ...si, valeur: v })} aria-label="Valeur de la condition" />}</Field> : null}
    </div>
    {si.variable && multi ? (P.length ? <div className="flex flex-wrap gap-3" data-codif-valeurs="">{P.map((x) => <Check key={x.value} checked={L.includes(x.value)} onChange={(c) => set({ ...si, valeurs: c ? uniq([...L, x.value]) : L.filter((y) => y !== x.value), valeur: undefined })} label={<span translate="no">{x.label}</span>} />)}</div>
      : <Field label="Valeurs (séparées par des virgules)"><TI value={L.join(', ')} onChange={(v) => set({ ...si, valeurs: v.split(/\s*[,;]\s*/).filter(Boolean), valeur: undefined })} aria-label="Valeurs de la condition" /></Field>) : null}
  </div>);
}
// table de correspondance : liste, « ＋ Créer une table » sur place (fiche) et lien vers l'onglet des tables
function CodifTableChoix({ db, value, onChange, source = 'libre', aria, label = 'Table' }) {
  const nav = useContext(CodifNav); const [cree, setCree] = useState(false);
  const T = codifTables(db).filter((t) => (source === 'libre' ? t.source === 'libre' : true));
  return (<div className="grid gap-1" data-codif-table-choix="">
    <Field label={label}><SI plain value={value || ''} onChange={onChange} options={[{ value: '', label: T.length ? 'Table…' : 'Aucune table pour l’instant' }, ...T.map((t) => ({ value: t.id, label: t.nom, donnee: true }))]} aria-label={aria || 'Table'} /></Field>
    <div className="flex flex-wrap gap-2 text-sm"><button type="button" className="linkish" onClick={() => setCree(true)} data-codif-table-creer="">＋ Créer une table</button>
      {nav.allerTables ? <button type="button" className="linkish" onClick={nav.allerTables} data-codif-tables-lien="">Voir les tables de correspondance ↗</button> : null}</div>
    {cree ? <Sheet title="Nouvelle table de correspondance" sub="Elle est reliée à cet élément dès son enregistrement." onClose={() => setCree(false)}>
      <CodifTableEditeur db={db} t={{ nom: '', source, lignes: [] }} onFin={(id) => { setCree(false); if (id) onChange(id); }} />
    </Sheet> : null}
  </div>);
}

/* ---------- réglages d'un élément ---------- */
// mise en forme commune (repliée) : largeur, remplissage, alignement, casse, caractères gardés, accents, lettres et chiffres seulement
function CodifBriqueForme({ b, set }) {
  const n = [b.largeur, b.casse, b.garder, b.sansAccents, b.alnum].filter((x) => x && x !== '0').length;
  return (<details className="rounded-md border border-line p-2" data-codif-forme=""><summary className="cursor-pointer text-sm font-semibold">Mise en forme{n ? ` · ${n}` : ''}</summary>
    <div className="mt-2 grid gap-2">
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))' }}>
        <Field label="Largeur fixe"><NI value={b.largeur || ''} onChange={(v) => set({ largeur: v })} placeholder="libre" aria-label="Largeur fixe" /></Field>
        <Field label="Compléter avec"><TI value={b.remplir === undefined ? '' : b.remplir} onChange={(v) => set({ remplir: v.slice(0, 1) })} placeholder="espace" maxLength={1} aria-label="Caractère de remplissage" /></Field>
        <Field label="Alignement"><SI plain value={b.aligne || 'gauche'} onChange={(v) => set({ aligne: v })} options={[{ value: 'gauche', label: 'À gauche' }, { value: 'droite', label: 'À droite' }]} aria-label="Alignement" /></Field>
        <Field label="Casse"><SI plain value={b.casse || ''} onChange={(v) => set({ casse: v })} options={[{ value: '', label: 'Inchangée' }, { value: 'maj', label: 'MAJUSCULES' }, { value: 'min', label: 'minuscules' }]} aria-label="Casse" /></Field>
        <Field label="Garder seulement"><NI value={b.garder || ''} onChange={(v) => set({ garder: v })} placeholder="tout" aria-label="Nombre de caractères gardés" /></Field>
        <Field label="… caractères"><SI plain value={b.garderDe || 'debut'} onChange={(v) => set({ garderDe: v })} options={[{ value: 'debut', label: 'du début' }, { value: 'fin', label: 'de la fin' }]} aria-label="Caractères gardés depuis" /></Field>
      </div>
      <div className="flex flex-wrap gap-4"><Check checked={b.sansAccents} onChange={(v) => set({ sansAccents: v })} label="Sans accents" /><Check checked={b.alnum} onChange={(v) => set({ alnum: v })} label="Lettres et chiffres seulement (sans espaces ni ponctuation)" /></div>
      <p className="help">Ex. « 3 caractères, compléter avec 0, à droite » : 7 → 007.</p>
    </div></details>);
}
// condition d'un élément (repliée) : seulement si…, sinon rien (ou place réservée)
function CodifBriqueCondition({ db, b, set, autres }) {
  const si = b.si || {};
  return (<details className="rounded-md border border-line p-2" open={!!si.variable} data-codif-cond=""><summary className="cursor-pointer text-sm font-semibold">Condition{si.variable ? ' · ✓' : ''}</summary>
    <div className="mt-2 grid gap-2">
      <p className="help">L’élément ne s’écrit que si la condition est remplie ; sinon rien. Pour écrire autre chose sinon, utilisez l’élément « Selon… ».</p>
      <CodifCondEditeur db={db} si={si} set={(x) => set({ si: x })} autres={autres} toujours />
      {si.variable && num(b.largeur) > 0 ? <Check checked={b.reserver} onChange={(v) => set({ reserver: v })} label="Si la condition n’est pas remplie, réserver la place (caractères de remplissage)" /> : null}
    </div></details>);
}
function CodifBriqueEditeur({ db, stade, b, set, autres, interne }) {
  const def = CODIF_VARS.find((v) => v.id === b.variable) || {}; const parties = uniq(CODIF_STADES.flatMap((s) => codifParties(db, s.id)));
  const typeLabel = (CODIF_BRIQUES.find((x) => x.id === b.type) || {}).label || b.type;
  return (<div className="grid gap-3 rounded-md border border-line p-3" style={{ borderLeft: `4px solid hsl(${CODIF_TEINTES[b.type] || 0} 60% 50%)` }} {...(interne ? { 'data-codif-brique-int': '' } : { 'data-codif-brique-ed': '' })}>
    {interne ? null : <div className="flex flex-wrap items-baseline gap-2"><b>{CODIF_ICONES[b.type] || ''} {typeLabel}</b><span className="help">{CODIF_BRIQUES_AIDE[b.type] || ''}</span></div>}
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      {interne ? null : <Field label="Nom de la partie" help="Facultatif : pour la reprendre à l’étape suivante, ou dans une condition."><TI value={b.nom || ''} onChange={(v) => set({ nom: v })} placeholder="ex. cuvée" aria-label="Nom de la partie" /></Field>}
      {b.type === 'texte' || b.type === 'sep' ? <Field label={b.type === 'sep' ? 'Séparateur' : 'Texte'}><TI value={b.valeur || ''} onChange={(v) => set({ valeur: v })} aria-label="Texte de la brique" /></Field> : null}
      {b.type === 'date' ? <><Field label="Élément"><SI plain value={b.champ || 'annee'} onChange={(v) => set({ champ: v, chiffres: (CODIF_DATES.find((x) => x.id === v) || {}).chiffres })} options={CODIF_DATES.map((x) => ({ value: x.id, label: x.label }))} aria-label="Élément de date" /></Field>
        <Field label="Écriture"><SI plain value={b.encodage || 'chiffres'} onChange={(v) => set({ encodage: v })} options={CODIF_ENCODAGES} aria-label="Écriture" /></Field>
        {b.encodage === 'table' ? <CodifTableChoix db={db} value={b.tableId} onChange={(v) => set({ tableId: v })} source="date" /> : b.encodage !== 'lettres' ? <Field label="Chiffres">{b.champ === 'annee' ? <SI plain value={String(b.chiffres || 2)} onChange={(v) => set({ chiffres: +v })} options={[{ value: '1', label: '1 (6)' }, { value: '2', label: '2 (26)' }, { value: '4', label: '4 (2026)' }]} aria-label="Chiffres" /> : <NI value={b.chiffres || ''} onChange={(v) => set({ chiffres: v })} aria-label="Chiffres" />}</Field> : null}</> : null}
      {b.type === 'millesime' ? <><Field label="Chiffres"><SI plain value={String(b.chiffres || 2)} onChange={(v) => set({ chiffres: +v })} options={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '4', label: '4' }]} aria-label="Chiffres du millésime" /></Field>
        <Field label="Écriture"><SI plain value={b.encodage || 'chiffres'} onChange={(v) => set({ encodage: v })} options={CODIF_ENCODAGES} aria-label="Écriture du millésime" /></Field>
        {b.encodage === 'table' ? <CodifTableChoix db={db} value={b.tableId} onChange={(v) => set({ tableId: v })} source="date" /> : null}
        <Field label="Plusieurs millésimes"><SI plain value={b.mode || 'tous'} onChange={(v) => set({ mode: v })} options={[{ value: 'tous', label: 'Tous (19/20)' }, { value: 'majoritaire', label: 'Le majoritaire' }, { value: 'premier', label: 'Le plus ancien' }, { value: 'dernier', label: 'Le plus récent' }]} aria-label="Plusieurs millésimes" /></Field>
        <Field label="Entre deux millésimes"><TI value={b.sep === undefined ? '/' : b.sep} onChange={(v) => set({ sep: v })} aria-label="Séparateur des millésimes" /></Field>
        <Field label="Sans millésime"><TI value={b.nv === undefined ? 'NV' : b.nv} onChange={(v) => set({ nv: v })} aria-label="Texte sans millésime" /></Field></> : null}
      {b.type === 'compteur' ? <><Field label="Écriture"><SI plain value={b.alphabet || 'num'} onChange={(v) => set({ alphabet: v })} options={[{ value: 'num', label: 'Chiffres (01, 02…)' }, { value: 'alpha', label: 'Lettres (A, B… Z, AA)' }, { value: 'alphaInv', label: 'Lettres à rebours (Z, Y, X…)' }, { value: 'perso', label: 'Alphabet personnalisé' }]} aria-label="Écriture du compteur" /></Field>
        {b.alphabet === 'perso' ? <Field label="Caractères, dans l’ordre"><TI value={b.caracteres || ''} onChange={(v) => set({ caracteres: v })} placeholder="ABCDEFGHJKLMNPRSTUVWXYZ" aria-label="Alphabet personnalisé" /></Field> : null}
        <Field label="Longueur minimale"><NI value={b.chiffres || ''} onChange={(v) => set({ chiffres: v })} aria-label="Longueur du compteur" /></Field>
        <Field label="Départ"><NI value={b.depart === undefined ? '' : b.depart} onChange={(v) => set({ depart: v })} placeholder="1" aria-label="Départ du compteur" /></Field>
        <Field label="Pas"><NI value={b.pas || ''} onChange={(v) => set({ pas: v })} placeholder="1" aria-label="Pas du compteur" /></Field>
        <Field label="Remise à zéro"><SI plain value={b.raz || 'jamais'} onChange={(v) => set({ raz: v })} options={CODIF_RAZ.map((x) => ({ value: x.id, label: x.label }))} aria-label="Remise à zéro" /></Field></> : null}
      {b.type === 'variable' ? <><Field label="Donnée"><CodifVarSelect db={db} value={b.variable || ''} onChange={(v) => set({ variable: v, ...((CODIF_VARS.find((x) => x.id === v) || {}).liste ? {} : { rendu: b.rendu === 'table' ? 'table' : 'valeur' }) })} aria-label="Donnée du lot" /></Field>
        <Field label="Écrite comme"><SI plain value={b.rendu || 'valeur'} onChange={(v) => set({ rendu: v })} options={[{ value: 'valeur', label: def.liste ? 'Libellé' : 'Valeur' }, ...(def.liste ? [{ value: 'court', label: 'Code court de la liste' }] : []), { value: 'table', label: 'Table de correspondance' }]} aria-label="Écriture de la donnée" /></Field>
        {b.rendu === 'table' ? <CodifTableChoix db={db} value={b.tableId} onChange={(v) => set({ tableId: v })} source={def.liste || ['dosage', 'format', 'marc'].includes(b.variable) ? b.variable : 'libre'} aria="Table de la donnée" /> : null}
        {def.ensemble ? <Field label="Entre deux valeurs"><TI value={b.sep || ''} onChange={(v) => set({ sep: v })} placeholder="(rien)" aria-label="Entre deux valeurs" /></Field> : null}
        <Field label="Si inconnue"><TI value={b.defaut || ''} onChange={(v) => set({ defaut: v })} placeholder="(rien)" aria-label="Valeur si inconnue" /></Field></> : null}
      {b.type === 'choix' ? <><CodifTableChoix db={db} value={b.tableId} onChange={(v) => set({ tableId: v })} aria="Table à choisir" label="Table (valeur choisie à la saisie)" />
        <Field label="Si rien n’est choisi"><TI value={b.defaut || ''} onChange={(v) => set({ defaut: v })} placeholder="(rien)" aria-label="Si rien n’est choisi" /></Field></> : null}
      {b.type === 'herite' ? <><Field label="Reprendre"><SI plain value={b.mode || 'tout'} onChange={(v) => set({ mode: v })} options={[{ value: 'tout', label: 'Le code entier' }, { value: 'partie', label: 'Une partie nommée' }, { value: 'position', label: 'Des caractères (position)' }]} aria-label="Reprise du code" /></Field>
        {b.mode === 'partie' ? <Field label="Partie"><SI plain value={b.partie || ''} onChange={(v) => set({ partie: v })} options={[{ value: '', label: parties.length ? 'Partie…' : 'Aucune partie nommée' }, ...uniq([...parties, ...(b.partie ? [b.partie] : [])]).map((p) => ({ value: p, label: p, donnee: true }))]} aria-label="Partie reprise" /></Field> : null}
        {b.mode === 'position' ? <><Field label="Du caractère"><NI value={b.debut || ''} onChange={(v) => set({ debut: v })} placeholder="1" aria-label="Du caractère" /></Field><Field label="Au caractère"><NI value={b.fin || ''} onChange={(v) => set({ fin: v })} placeholder="fin" aria-label="Au caractère" /></Field></> : null}
        <Field label="Si absent"><TI value={b.defaut || ''} onChange={(v) => set({ defaut: v })} placeholder="(rien)" aria-label="Si absent" /></Field></> : null}
    </div>
    {b.type === 'selon' ? <CodifSelonEditeur db={db} stade={stade} b={b} set={set} autres={autres} /> : null}
    {b.type === 'compteur' && autres.length ? <Group label="Un compteur distinct pour chaque combinaison de" help="ex. marque + cuvée + format : chaque combinaison a sa propre suite de numéros."><div className="flex flex-wrap gap-3">{autres.map((n) => <Check key={n} checked={(b.razParties || []).includes(n)} onChange={(v) => set({ razParties: v ? uniq([...(b.razParties || []), n]) : (b.razParties || []).filter((x) => x !== n) })} label={<span translate="no">{n}</span>} />)}</div></Group> : null}
    {b.type === 'herite' && !(codifStadeDef(stade) || {}).parent ? <Notice tone="warn">Ce stade n’a pas d’étape précédente : rien à reprendre.</Notice> : null}
    {b.type === 'selon' ? null : <CodifBriqueForme b={b} set={set} />}
    {b.type === 'selon' || interne ? null : <CodifBriqueCondition db={db} b={b} set={set} autres={autres} />}
  </div>);
}
// liste d'éléments d'un cas (ou du « sinon ») : petits éléments simples, réglés sur place
function CodifSousListe({ db, stade, L, set, titre }) {
  const [ouv, setOuv] = useState(-1); const T = useCodifT(); const [aj, setAj] = useState('');
  const types = CODIF_BRIQUES.filter((x) => !CODIF_SELON_INTERDITS.includes(x.id) && (x.id !== 'herite' || (codifStadeDef(stade) || {}).parent));
  const maj = (i, p) => set(L.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (<div className="grid gap-1" data-codif-sous-liste="">
    <div className="lbl">{titre}</div>
    {L.length ? L.map((x, i) => (<div key={i} className="grid gap-1">
      <div className="flex flex-wrap items-center gap-1"><span className="chip" style={{ background: codifFond(x.type, true) }}>{CODIF_ICONES[x.type]}</span><span className="text-sm" translate="no">{codifBriqueResume(db, x, T)}</span>
        <span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => setOuv(ouv === i ? -1 : i)} aria-label={`Régler l’élément ${i + 1}`}>⚙</Btn><Btn size="sm" kind="ghost" onClick={() => { set(L.filter((y, k) => k !== i)); setOuv(-1); }} aria-label={`Retirer l’élément ${i + 1}`}>✕</Btn></span></div>
      {ouv === i ? <CodifBriqueEditeur db={db} stade={stade} b={x} set={(p) => maj(i, p)} autres={[]} interne /> : null}
    </div>)) : <span className="help">Rien ne s’écrit.</span>}
    <div className="flex flex-wrap items-center gap-1"><SI plain value={aj} onChange={setAj} options={[{ value: '', label: 'Ajouter…' }, ...types.map((x) => ({ value: x.id, label: `${CODIF_ICONES[x.id]} ${x.label}` }))]} aria-label={`Ajouter un élément : ${titre}`} />
      <Btn size="sm" disabled={!aj} onClick={() => { set([...L, codifBriqueNeuve(aj)]); setOuv(L.length); setAj(''); }}>＋</Btn></div>
  </div>);
}
// « Selon… » : cas (si… alors…), dans l'ordre, puis « sinon »
function CodifSelonEditeur({ db, stade, b, set, autres }) {
  const C = (b.cas || []).filter(Boolean); const setC = (i, p) => set({ cas: C.map((c, k) => (k === i ? { ...c, ...p } : c)) });
  const bouger = (i, d) => { const j = i + d; if (j < 0 || j >= C.length) return; const X = [...C]; [X[i], X[j]] = [X[j], X[i]]; set({ cas: X }); };
  return (<div className="grid gap-2" data-codif-selon="">
    <p className="help">Les cas sont lus dans l’ordre : le premier dont la condition est remplie s’écrit ; si aucun ne l’est, « Sinon » s’écrit.</p>
    {C.map((c, i) => (<div key={c.id || i} className="grid gap-2 rounded-md border border-line p-2" data-codif-cas={i} style={{ background: codifFond('selon') }}>
      <div className="flex flex-wrap items-center gap-2"><b>{i ? 'Sinon si' : 'Si'}</b><span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => bouger(i, -1)} aria-label={`Monter le cas ${i + 1}`}>↑</Btn><Btn size="sm" onClick={() => bouger(i, 1)} aria-label={`Descendre le cas ${i + 1}`}>↓</Btn><Btn size="sm" kind="ghost" disabled={C.length < 2} onClick={() => set({ cas: C.filter((x, k) => k !== i) })} aria-label={`Retirer le cas ${i + 1}`}>✕</Btn></span></div>
      <CodifCondEditeur db={db} si={c.si} set={(x) => setC(i, { si: x || { variable: '', test: 'egal' } })} autres={autres} label="Donnée" />
      <CodifSousListe db={db} stade={stade} L={(c.briques || []).filter(Boolean)} set={(L) => setC(i, { briques: L })} titre="Alors écrire" />
    </div>))}
    <div><Btn size="sm" onClick={() => set({ cas: [...C, { id: `cas${Date.now().toString(36)}`, si: { variable: ((C[C.length - 1] || {}).si || {}).variable || 'couleur', test: ((C[C.length - 1] || {}).si || {}).test || 'egal', valeur: '' }, briques: [] }] })} data-codif-cas-ajouter="">＋ Sinon si…</Btn></div>
    <div className="rounded-md border border-dashed border-line p-2"><CodifSousListe db={db} stade={stade} L={(b.sinon || []).filter(Boolean)} set={(L) => set({ sinon: L })} titre="Sinon écrire" /></div>
  </div>);
}

// exemples pour l'aperçu : lots réels du stade précédent (ou du stade), sinon exemple vide
function codifExemples(db, R, stade) {
  const st = codifStadeDef(stade) || {}; const lots = Object.values(R.lots || {}).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const L = (f) => lots.filter(f).slice(0, 80).map((l) => ({ value: `lot:${l.id}`, label: `${l.code}${l.designation && l.designation !== l.code ? ` · ${l.designation}` : ''}` }));
  if (st.coll === 'habillages') return [...(db.lotsFinis || []).map((f) => ({ value: `fini:${f.id}`, label: `${f.code} · lot fini` })), ...(stade === 'expedition' ? habillages(db).filter((h) => h.type !== 'carton').map((h) => ({ value: `hab:${h.id}`, label: `${h.code} · habillage` })) : [])];
  if (stade === 'degorgement') return L((l) => l.type === 'cuvee_tirage');
  if (stade === 'fraction') return L((l) => l.type === 'pressee');
  return L(() => true);
}
function codifCtxExemple(db, R, stade, ex, date, heure, choix, fictif) {
  if (ex === 'fictif' || (!ex && fictif)) return { ...codifCtxFictif(db, stade, fictif, date, heure), choix: { ...((fictif || {}).choix || {}), ...(choix || {}) } }; // 0.63.0-alpha.1 : exemple fictif (rien de la base)
  const base = { date, heure, choix };
  const [k, id] = String(ex || '').split(':'); if (!id) return base;
  if (k === 'fini' || k === 'hab') return { ...codifCtxHabillage(db, R, { date, heure, source: { type: k === 'fini' ? 'fini' : 'habillage', id }, nb: (habillageSource(db, { type: k === 'fini' ? 'fini' : 'habillage', id }) || {}).nb, choix }), date, heure, choix };
  const l = R.lots[id]; if (!l) return base; const st = codifStadeDef(stade) || {};
  const c = codifCtxLot(db, R, id); const par = st.parent ? { parent: codifParent(l), parentCtx: c } : {};
  if (stade === 'degorgement') { const tir = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === id); return { ...base, ...c, ...par, nb: tir ? tir.nbBouteilles : '', volBouteilleL: tir ? tir.volBouteilleL : '', choix }; }
  if (stade === 'fraction') { const fr = fracPress(db)[0]; return { ...base, ...c, ...par, fractionId: fr ? fr.id : '', comp: { ...(c.comp || {}), fractions: fr ? { [fr.id]: 1 } : {} }, choix }; }
  if (stade === 'marc') { const o = (db.ops || []).find((x) => x && x.type === 'pressurage' && x.parentLotId === id); return { ...base, ...c, marc: o && o.marc ? o.marc.num : '', choix }; }
  return { ...base, ...c, ...par, codeFournisseur: l.codeFournisseur || '', choix };
}

/* ---------- atelier visuel ---------- */
// code d'exemple découpé en segments (un par élément) : clic = régler, glisser-déposer = déplacer
function CodifSegments({ db, briques, g, sel, setSel, deplacer }) {
  const T = useCodifT(); const [drag, setDrag] = useState(-1); const [sur, setSur] = useState(-1);
  const parts = (g && g.parts) || {};
  return (<div className="grid gap-1" data-codif-segments="">
    <div className="flex flex-wrap items-stretch gap-1" role="listbox" aria-label="Éléments du code (cliquer pour régler, glisser pour déplacer)">
      {briques.map((b, i) => { const v = parts[codifNomBrique(b, i)]; const vide = v === undefined || v === '';
        return (<button key={i} type="button" role="option" aria-selected={sel === i} data-codif-brique={i} draggable
          onClick={() => setSel(i)} onDragStart={(e) => { setDrag(i); try { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* navigateur sans glisser-déposer */ } }}
          onDragOver={(e) => { e.preventDefault(); setSur(i); }} onDragLeave={() => setSur(-1)} onDragEnd={() => { setDrag(-1); setSur(-1); }}
          onDrop={(e) => { e.preventDefault(); const de = drag >= 0 ? drag : +((e.dataTransfer && e.dataTransfer.getData('text/plain')) || -1); setDrag(-1); setSur(-1); if (de >= 0 && de !== i) deplacer(de, i); }}
          onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); deplacer(i, i + (e.key === 'ArrowLeft' ? -1 : 1)); } }}
          className={cx('codif-seg rounded-md border px-2 py-1 text-left', sel === i ? 'border-accent' : 'border-line', sur === i && drag !== i && 'codif-seg-sur')}
          style={{ background: codifFond(b.type, sel === i), outline: sel === i ? '2px solid var(--accent)' : undefined, opacity: drag === i ? 0.5 : 1, minWidth: 44, cursor: 'grab' }}
          title={codifBriqueResume(db, b, T)}>
          <span className={cx('disp block text-lg num', vide && 'text-ink2')} translate="no" style={{ whiteSpace: 'pre' }}>{vide ? '∅' : v}</span>
          <span className="block text-xs text-ink2">{CODIF_ICONES[b.type]} {b.nom ? <span translate="no">{b.nom}</span> : (CODIF_BRIQUES.find((x) => x.id === b.type) || {}).label}{b.si && b.si.variable ? ' · si' : ''}</span>
        </button>); })}
    </div>
    <p className="help">Cliquez sur un élément pour le régler ; faites-le glisser pour le déplacer (au clavier : Alt + ← / →). ∅ : rien d’écrit pour l’exemple choisi.</p>
  </div>);
}
// palette : un bouton par type d'élément, avec son explication
function CodifPalette({ stade, onAjouter }) {
  const st = codifStadeDef(stade) || {};
  return (<div className="grid gap-2" data-codif-palette="" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
    {CODIF_BRIQUES.filter((x) => x.id !== 'herite' || st.parent).map((x) => (<button key={x.id} type="button" className="rounded-md border border-line p-2 text-left" style={{ background: codifFond(x.id) }} onClick={() => onAjouter(x.id)} data-codif-ajouter={x.id} aria-label={`Ajouter : ${x.label}`}>
      <span className="block text-sm font-semibold">{CODIF_ICONES[x.id]} {x.label}</span><span className="block text-xs text-ink2">{CODIF_BRIQUES_AIDE[x.id]}</span></button>))}
  </div>);
}
// diagramme : les éléments dans l'ordre ; une condition ouvre deux branches (oui / non), un « Selon… » une branche par cas
function CodifDiagrammeVue({ db, briques, sel, setSel }) {
  const T = useCodifT(); const N = codifDiagramme(db, briques, T);
  return (<ol className="codif-diag grid gap-1" data-codif-diagramme="" aria-label="Diagramme de la règle">
    {N.map((n) => (<li key={n.i} className="grid gap-1">
      <button type="button" className={cx('rounded-md border px-2 py-1 text-left text-sm', sel === n.i ? 'border-accent' : 'border-line')} style={{ background: codifFond(n.type, sel === n.i) }} onClick={() => setSel(n.i)} data-codif-noeud={n.i}>
        <b>{n.i + 1}. {CODIF_ICONES[n.type]} {n.label}</b>{n.resume ? <span translate="no"> — {n.resume}</span> : null}</button>
      {n.cas ? <div className="ml-4 grid gap-1 border-l-2 pl-3" style={{ borderColor: `hsl(${CODIF_TEINTES.selon} 60% 50%)` }} data-codif-branches="">
        {n.cas.map((c, k) => <div key={k} className="text-sm" data-codif-branche=""><span className="chip">◆ {k ? 'sinon si' : 'si'}</span> <span translate="no">{c.si}</span> <b>→</b> <span translate="no">{c.alors}</span></div>)}
        <div className="text-sm" data-codif-branche="sinon"><span className="chip">◇ sinon</span> <b>→</b> <span translate="no">{n.sinon}</span></div>
      </div> : null}
      {n.si ? <div className="ml-4 grid gap-1 border-l-2 pl-3 text-sm" style={{ borderColor: 'var(--line)' }} data-codif-branches="">
        <div data-codif-branche="oui"><span className="chip">◆ si</span> <span translate="no">{n.si}</span> <b>→</b> <span>écrit</span></div>
        <div data-codif-branche="sinon"><span className="chip">◇ sinon</span> <b>→</b> <span translate="no">{n.sinon}</span></div>
      </div> : null}
      {n.i < N.length - 1 ? <span className="ml-3 text-ink2" aria-hidden="true">↓</span> : null}
    </li>))}
  </ol>);
}
// aperçu : exemple réel (lot du stade ou du stade précédent), date, heure, choix des tables
// 0.63.0-alpha.1 : données réglables de l'exemple fictif (rien n'est lu dans la base) ; champs selon les données utilisées par la règle
function CodifFictifChamps({ db, stade, briques, f, set }) {
  const A = codifBriquesAplat(briques); const vars = new Set(A.flatMap((b) => [b.variable, b.si && b.si.variable].filter(Boolean))); const types = new Set(A.map((b) => b.type));
  const ceps = (db.lists.cepages || []).filter((c) => c && c.id); const pc = (m, id) => ((m || {})[id] ?? '');
  const setPc = (k, id, v) => set({ ...f, [k]: { ...(f[k] || {}), [id]: v === '' ? undefined : num(v) } });
  const mils = Object.keys(f.millesimes || {}); const m1 = mils[0] || ''; const m2 = mils[1] || '';
  const setMil = (a, pa, b, pb) => { const o = {}; if (/^\d{4}$/.test(a)) o[a] = num(pa) || 0; if (/^\d{4}$/.test(b)) o[b] = num(pb) || 0; set({ ...f, millesimes: o }); };
  const voir = (...ks) => ks.some((k) => vars.has(k));
  return (<details className="rounded-md border border-dashed border-line p-2" open data-codif-fictif="">
    <summary className="cursor-pointer text-sm font-semibold">Données de l’exemple fictif</summary>
    <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Group label="Cépages : % de cuvée / % de tailles"><div className="grid gap-1" data-codif-fictif-cepages="">{ceps.slice(0, 8).map((c) => <div key={c.id} className="flex items-center gap-1 text-sm"><span className="min-w-0 flex-1 truncate" translate="no">{c.label}</span>
        <input className="inp num w-16" inputMode="decimal" value={pc(f.cuvee, c.id)} onChange={(e) => setPc('cuvee', c.id, e.target.value)} aria-label={`${c.label} : % de cuvée`} />
        <input className="inp num w-16" inputMode="decimal" value={pc(f.tailles, c.id)} onChange={(e) => setPc('tailles', c.id, e.target.value)} aria-label={`${c.label} : % de tailles`} /></div>)}</div></Group>
      <Group label="Millésimes (%)"><div className="grid gap-1" data-codif-fictif-millesimes="">
        <div className="flex gap-1"><input className="inp num w-20" value={m1} onChange={(e) => setMil(e.target.value, (f.millesimes || {})[m1] || 100, m2, (f.millesimes || {})[m2])} aria-label="Millésime 1" /><input className="inp num w-16" value={(f.millesimes || {})[m1] ?? ''} onChange={(e) => setMil(m1, e.target.value, m2, (f.millesimes || {})[m2])} aria-label="% du millésime 1" /></div>
        <div className="flex gap-1"><input className="inp num w-20" value={m2} onChange={(e) => setMil(m1, (f.millesimes || {})[m1], e.target.value, (f.millesimes || {})[m2] || 0)} placeholder="2e (facultatif)" aria-label="Millésime 2" /><input className="inp num w-16" value={(f.millesimes || {})[m2] ?? ''} onChange={(e) => setMil(m1, (f.millesimes || {})[m1], m2, e.target.value)} aria-label="% du millésime 2" /></div></div></Group>
      <Field label="Revendication"><SI plain value={f.qualif || ''} onChange={(v) => set({ ...f, qualif: v })} options={qualifList(db).filter((q) => !q.masque).map((q) => ({ value: q.id, label: q.label, donnee: true }))} aria-label="Revendication de l’exemple" /></Field>
      {voir('fraction', 'fractions') || ['fraction', 'mout_recu'].includes(stade) ? <Field label="Fraction"><SI plain value={f.fractionId || ''} onChange={(v) => set({ ...f, fractionId: v })} options={fracList(db).map((x) => ({ value: x.id, label: x.label, donnee: true }))} aria-label="Fraction de l’exemple" /></Field> : null}
      {voir('couleur') ? <Field label="Couleur"><SI plain value={f.couleur || ''} onChange={(v) => set({ ...f, couleur: v })} options={couleurList(db).map((x) => ({ value: x.id, label: x.label, donnee: true }))} aria-label="Couleur de l’exemple" /></Field> : null}
      {voir('marc') ? <Field label="N° de marc"><TI value={String(f.marc ?? '')} onChange={(v) => set({ ...f, marc: v })} aria-label="N° de marc de l’exemple" /></Field> : null}
      {voir('apporteurNum') ? <Field label="N° interne du partenaire"><TI value={f.apporteurNum ?? ''} onChange={(v) => set({ ...f, apporteurNum: v })} aria-label="N° interne du partenaire de l’exemple" /></Field> : null}
      {voir('apporteurIdent') ? <Field label="Identifiant officiel du partenaire"><TI value={f.apporteurIdent ?? ''} onChange={(v) => set({ ...f, apporteurIdent: v })} aria-label="Identifiant officiel de l’exemple" /></Field> : null}
      {voir('dosage', 'dosageMention') ? <Field label="Dosage (g/L)"><TI value={String(f.dosage ?? '')} onChange={(v) => set({ ...f, dosage: v })} aria-label="Dosage de l’exemple" /></Field> : null}
      {voir('nb') ? <Field label="Nombre de bouteilles"><TI value={String(f.nb ?? '')} onChange={(v) => set({ ...f, nb: v })} aria-label="Nombre de bouteilles de l’exemple" /></Field> : null}
      {types.has('herite') ? <Field label="Code de l’étape précédente"><TI value={f.parent || ''} onChange={(v) => set({ ...f, parent: v })} aria-label="Code de l’étape précédente de l’exemple" /></Field> : null}
      {voir('codeFournisseur') ? <Field label="Code du lot chez le fournisseur"><TI value={f.codeFournisseur || ''} onChange={(v) => set({ ...f, codeFournisseur: v })} aria-label="Code fournisseur de l’exemple" /></Field> : null}
    </div>
    <p className="help">Exemple inventé, sans rien lire dans vos lots ; pratique sur une base vide.</p>
  </details>);
}
function CodifApercu({ db, stade, briques, ap, setAp, E, g }) {
  const T = uniq(codifBriquesAplat(briques).filter((b) => (b.type === 'choix' && b.tableId) || (b.si && String(b.si.variable || '').startsWith('choix:'))).map((b) => (b.type === 'choix' ? b.tableId : b.si.variable.slice(6)))).map((id) => codifTable(db, id)).filter(Boolean);
  return (<div className="grid gap-2 rounded-md border border-line p-3" data-codif-apercu="">
    <div className="lbl">Aperçu en direct</div>
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Field label="Sur l’exemple"><SI plain value={ap.ex} onChange={(v) => setAp({ ...ap, ex: v })} options={[{ value: 'fictif', label: 'Exemple fictif (réglable)' }, { value: '', label: 'Exemple vide (date seule)' }, ...E.map((x) => ({ ...x, donnee: true }))]} aria-label="Exemple de l’aperçu" /></Field>
      <Field label="Date de l’opération"><DI value={ap.date} onChange={(v) => setAp({ ...ap, date: v })} aria-label="Date de l’aperçu" /></Field>
      <Field label="Heure"><TI value={ap.heure} onChange={(v) => setAp({ ...ap, heure: v })} placeholder="hh:mm" aria-label="Heure de l’aperçu" /></Field>
      {T.map((t) => <Field key={t.id} label={t.nom}><SI plain value={ap.choix[t.id] || ''} onChange={(v) => setAp({ ...ap, choix: { ...ap.choix, [t.id]: v } })} options={[{ value: '', label: '—' }, ...(t.lignes || []).map((l) => ({ value: l.id, label: l.libelle || l.cle, donnee: true }))]} aria-label={t.nom} /></Field>)}
    </div>
    {ap.ex === 'fictif' ? <CodifFictifChamps db={db} stade={stade} briques={briques} f={ap.fictif || codifFictifDefaut(db, stade)} set={(v) => setAp({ ...ap, fictif: v })} /> : null}
    {g && g.ok ? <div className="flex flex-wrap items-baseline gap-3"><span className="text-sm text-ink2">Code obtenu :</span><span className="disp text-2xl num" translate="no" data-codif-resultat="" style={{ whiteSpace: 'pre' }}>{g.code}</span></div>
      : <Notice tone="bad">{(g && g.msg) || 'Aperçu impossible.'}</Notice>}
    {g && (g.avert || []).length ? <p className="text-warn text-sm">{g.avert.join(' ')}</p> : null}
  </div>);
}
// 0.49.0-alpha.1 (IA10, usage codification, niveau 0 : moteur 17ad-ia-regle.js) : la règle dite en une phrase → briques contrôlées
// (codifValider), chargées dans l'éditeur avec l'aperçu habituel ; seuls la phrase et les noms des tables partent
function CodifDicter({ db, stade, onBriques }) {
  const ia = useIaUsage(); const [phrase, setPhrase] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(null);
  const decrire = async () => {
    if (busy || !phrase.trim()) return; setBusy(true); setErr(null);
    try { const P = iaCodifPrompt(db, stade, phrase); const r = await ia.demander('codification', P); if (!r) return; const x = iaCodifBriques(db, stade, r.valeur, P.codes);
      if (x.ok) { onBriques(x.briques, r.trace); if (x.ignores.length) setErr({ avert: true, msg: 'Des éléments de la proposition ont été écartés :', ignores: x.ignores }); } else setErr({ msg: x.msg, ignores: x.ignores }); }
    finally { setBusy(false); }
  };
  return (<div className="grid gap-2" data-codif-dicter="">
    <Field label="Décrire la règle en une phrase" help="ex. « P, l’année sur deux chiffres, un tiret, puis un compteur sur deux chiffres remis à zéro chaque année »"><TA value={phrase} onChange={setPhrase} rows={2} aria-label="Règle de codification en une phrase" /></Field>
    <div><IaBouton usage="codification" busy={busy} disabled={!phrase.trim()} onClick={decrire}>Décrire la règle</IaBouton></div>
    {err ? <Notice tone={err.avert ? 'warn' : 'bad'} title={err.avert ? 'Briques chargées, à vérifier' : 'Briques proposées refusées'}><span>{err.msg}</span>{(err.ignores || []).length ? <ul className="list-disc pl-5">{err.ignores.map((x, k) => <li key={k}>{x}</li>)}</ul> : null}</Notice> : null}
  </div>);
}

// assistant : questions simples → règle chargée dans l'atelier (rien n'est enregistré avant « Enregistrer la règle »)
function CodifAssistantSheet({ db, R, stade, onClose, onBriques }) {
  const [r, setR] = useState(() => { const m = String((codifStadeDef(stade) || {}).defaut || '').match(/^([A-Z]{1,3})(?=[\s+-])/); return { ...CODIF_ASSISTANT_DEFAUT, prefixe: m ? m[1] : 'L', raz: stade === 'marc' || stade.startsWith('mout') ? 'campagne' : 'annee' }; });
  const Q = codifAssistantQuestions(stade, r); const D = codifAssistantDonnees(stade);
  const res = codifAssistant(stade, r); const E = useMemo(() => codifExemples(db, R, stade), [db, R, stade]);
  const g = useMemo(() => (res.ok ? (() => { try { return codifGenerer(db, stade, codifCtxExemple(db, R, stade, (E[0] || {}).value || 'fictif', todayISO(), '08:30', {}), { briques: res.briques }); } catch (e) { return null; } })() : null), [db, R, stade, E, JSON.stringify(r)]);
  const T = useCodifT();
  return (<Sheet title="🪄 Créer la règle avec l’assistant" sub={(codifStadeDef(stade) || {}).label} onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" disabled={!res.ok} onClick={() => { onBriques(res.briques); onClose(); }} data-codif-assistant-ok="">Utiliser cette règle</Btn></>}>
    <div className="grid gap-3" data-codif-assistant="">
      {Q.map((q, k) => (<div key={q.id} className="grid gap-1 rounded-md border border-line p-3" data-codif-assistant-q={q.id}>
        <div className="font-semibold">{k + 1}. {q.texte}</div>{q.aide ? <p className="help">{q.aide}</p> : null}
        {q.type === 'texte' ? <TI value={r[q.id] || ''} onChange={(v) => setR({ ...r, [q.id]: v })} maxLength={20} aria-label={q.texte} /> : null}
        {q.type === 'oui_non' ? <div className="flex gap-4"><Check checked={!!r[q.id]} onChange={(v) => setR({ ...r, [q.id]: v })} label="Oui" /></div> : null}
        {q.type === 'choix' ? <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={q.texte}>{q.options.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={String(r[q.id]) === v} className={cx('btn btn-sm', String(r[q.id]) === v && 'btn-primary')} onClick={() => setR({ ...r, [q.id]: v })} data-codif-assistant-option={`${q.id}:${v}`}>{l}</button>)}</div> : null}
        {q.type === 'multi' ? <div className="flex flex-wrap gap-3">{D.map(([v, l]) => <Check key={v} checked={(r.donnees || []).includes(v)} onChange={(c) => setR({ ...r, donnees: c ? [...(r.donnees || []), v] : (r.donnees || []).filter((x) => x !== v) })} label={l} />)}</div> : null}
      </div>))}
      <div className="rounded-md border border-line p-3" data-codif-assistant-apercu="">
        {res.ok ? <><div className="flex flex-wrap items-baseline gap-3"><span className="text-sm text-ink2">Exemple :</span><span className="disp text-2xl num" translate="no" data-codif-assistant-code="">{g && g.ok ? g.code : '—'}</span></div><p className="help" translate="no">{codifRegleResume(db, res.briques, T)}</p></> : <Notice tone="warn">{res.msg}</Notice>}
      </div>
    </div>
  </Sheet>);
}
// modèles de départ adaptés au stade (une table nécessaire est reprise par son nom, ou créée avec des lignes d'exemple)
// 0.61.0-alpha.3 : modèles simples, puis ceux du stade tirés des chaînes types « négoce » et « maison » (anonymisées)
function CodifModeleCarte({ m, onPrendre }) {
  return (<div className="card codif-modele-carte grid content-start gap-2 p-3" data-codif-modele={m.id}>
    <div className="flex flex-wrap items-center gap-2">{m.chaine ? <Chip tone="info" data-codif-modele-chaine={m.chaine}>Chaîne type</Chip> : m.expl ? <span className="font-semibold" translate="no" data-codif-modele-expl={m.expl}>{m.label}</span> : <span className="font-semibold">{m.label}</span>}</div>
    {m.exemple ? <div className="codif-etiquette"><span className="codif-etiquette-l">Exemple</span><span className="disp num" translate="no">{m.exemple}</span></div> : null}
    <p className="help">{m.desc}</p>
    {(m.tables || []).length ? <p className="text-xs text-ink2">Table utilisée : {m.tables.map((t) => t.nom).join(', ')} (reprise si elle existe, sinon créée avec des lignes d’exemple à compléter).</p> : null}
    <div><Btn size="sm" kind="primary" onClick={() => onPrendre(m)} data-codif-modele-ok={m.id}>Utiliser ce modèle</Btn></div>
  </div>);
}
function CodifModelesSheet({ stade, onClose, onBriques }) {
  const { db, act, uid } = useApp(); const M = [...codifModelesExplPour(db, stade), ...codifModelesPour(stade)];
  const prendre = (m) => { const r = act((d) => { const x = codifModeleCharger(d, m.id, { par: uid }); if (x.ok && x.unicite) codifRegleOptions(d, stade, { unicite: x.unicite }); return x; }, null); if (r && r.ok) { onBriques(r.briques, r.tablesCreees, r.modele); onClose(); } };
  const groupes = [{ id: 'expl', titre: 'Modèles de l’exploitation', aide: 'Enregistrés dans votre base (importés ou créés ici) ; jamais publiés.', L: M.filter((m) => m.expl) }, // 0.63.0-alpha.1
    { id: 'simples', titre: 'Modèles simples', aide: 'Des règles courantes, à adapter.', L: M.filter((m) => !m.chaine && !m.expl) },
    ...CODIF_CHAINES.map((c) => ({ id: c.id, titre: CODIF_CHAINES_COURT[c.id] || c.label, aide: c.label, L: M.filter((m) => m.chaine === c.id) }))].filter((g) => g.L.length);
  return (<Sheet title="📋 Partir d’un modèle" sub={(codifStadeDef(stade) || {}).label} onClose={onClose} footer={<Btn onClick={onClose}>Annuler</Btn>}>
    <div className="grid gap-4" data-codif-modeles="">
      {groupes.map((g) => (<section key={g.id} className="grid gap-2" data-codif-modeles-groupe={g.id}>
        <div><div className="lbl">{g.titre}</div><p className="help">{g.aide}</p>{g.id === 'simples' || g.id === 'expl' ? null : <p className="help">La règle de ce stade dans cette façon de coder ; toute la chaîne se charge depuis « 🤖 Assistant IA & chaînes types ».</p>}</div>
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))' }}>{g.L.map((m) => <CodifModeleCarte key={m.id} m={m} onPrendre={prendre} />)}</div>
      </section>))}
    </div>
  </Sheet>);
}
// atelier d'une version : segments, palette, réglages de l'élément choisi, diagramme, règle en clair, aperçu
function CodifAtelier({ db, R, stade, ed, setEd, onEnregistrer, onAnnuler, libelleOk }) {
  const T = useCodifT(); const [sel, setSel] = useState(ed.briques.length ? 0 : -1);
  const E = useMemo(() => codifExemples(db, R, stade), [db, R, stade]);
  const [ap, setAp] = useState(() => ({ ex: (E[0] || {}).value || 'fictif', date: todayISO(), heure: '08:30', choix: {}, fictif: codifFictifDefaut(db, stade) })); // 0.63.0-alpha.1 : exemple fictif par défaut sur une base vide
  const g = useMemo(() => { if (!ed.briques.length) return null; try { return codifGenerer(db, stade, codifCtxExemple(db, R, stade, ap.ex, ap.date, ap.heure, ap.choix, ap.ex === 'fictif' ? ap.fictif : null), { briques: ed.briques }); } catch (e) { return { ok: false, msg: String(e.message || e) }; } }, [db, R, stade, ap, ed.briques]);
  const setB = (i, patch) => setEd((e) => ({ ...e, briques: e.briques.map((b, k) => (k === i ? { ...b, ...patch } : b)) }));
  const deplacer = (de, a) => setEd((e) => { const B = [...e.briques]; if (a < 0 || a >= B.length || de === a) return e; const [x] = B.splice(de, 1); B.splice(a, 0, x); setSel(a); return { ...e, briques: B }; });
  const ajouter = (type) => setEd((e) => { const B = [...e.briques]; const at = sel >= 0 && sel < B.length ? sel + 1 : B.length; B.splice(at, 0, codifBriqueNeuve(type)); setSel(at); return { ...e, briques: B }; });
  const retirer = (i) => { setEd((e) => ({ ...e, briques: e.briques.filter((x, k) => k !== i) })); setSel((s) => (s >= i ? Math.max(-1, s - 1) : s)); };
  const dupliquer = (i) => setEd((e) => { const B = [...e.briques]; B.splice(i + 1, 0, { ...clone(B[i]), nom: '' }); setSel(i + 1); return { ...e, briques: B }; });
  const b = ed.briques[sel];
  const autresTous = ed.briques.filter((x, k) => k !== sel).map((x) => codifNomBrique(x, ed.briques.indexOf(x)));
  return (<div className="card grid gap-4 p-3" data-codif-editeur="">
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
      <Field label="S’applique à partir du" help={<>Les lots déjà créés gardent leur code. Les opérations datées d’avant (vendanges saisies après coup…) reçoivent le code d’Œnotrack.{codifDesCampagne(db) && ed.des !== codifDesCampagne(db) ? <>{' '}<button type="button" className="linkish" onClick={() => setEd({ ...ed, des: codifDesCampagne(db) })} data-codif-des-campagne="">{`Depuis le début de la campagne (${fmtDate(codifDesCampagne(db))})`}</button></> : null}</>}><DI value={ed.des} onChange={(v) => setEd({ ...ed, des: v })} aria-label="Date d’effet" /></Field>
      <Field label="Note"><TI value={ed.note} onChange={(v) => setEd({ ...ed, note: v })} placeholder="ex. nouvelle étiquette 2027" aria-label="Note de la version" /></Field>
    </div>
    {ed.ia ? <Notice tone="info" title="Éléments proposés par l’IA">Vérifiez chaque élément et l’aperçu : la règle n’est enregistrée que par « Enregistrer la règle ».</Notice> : null}
    {ed.tablesCreees && ed.tablesCreees.length ? <Notice tone="info" title="Table créée avec des lignes d’exemple">{`${ed.tablesCreees.join(', ')} : complétez-la dans « Tables de correspondance ».`}</Notice> : null}
    <div className="grid gap-2"><div className="lbl">1. Le code, élément par élément</div>
      {ed.briques.length ? <CodifSegments db={db} briques={ed.briques} g={g} sel={sel} setSel={setSel} deplacer={deplacer} /> : <Empty>Aucun élément : ajoutez-en un ci-dessous, ou partez de l’assistant ou d’un modèle.</Empty>}
      {ed.briques.length ? <p className="text-sm" data-codif-phrase=""><span className="text-ink2">En clair : </span><span translate="no">{codifRegleResume(db, ed.briques, T)}</span></p> : null}
    </div>
    <div className="grid gap-2"><div className="lbl">2. Ajouter un élément{sel >= 0 ? ' (après l’élément choisi)' : ''}</div><CodifPalette stade={stade} onAjouter={ajouter} /></div>
    {ed.briques.length ? <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid content-start gap-2"><div className="lbl">3. Régler l’élément choisi</div>
        {b ? <><div className="flex flex-wrap gap-1" data-codif-brique-actions=""><Btn size="sm" onClick={() => deplacer(sel, sel - 1)} disabled={sel <= 0} aria-label={`Monter la brique ${sel + 1}`}>← Avant</Btn><Btn size="sm" onClick={() => deplacer(sel, sel + 1)} disabled={sel >= ed.briques.length - 1} aria-label={`Descendre la brique ${sel + 1}`}>Après →</Btn>
          <Btn size="sm" onClick={() => dupliquer(sel)}>Dupliquer</Btn><Btn size="sm" kind="ghost" onClick={() => retirer(sel)} aria-label={`Retirer la brique ${sel + 1}`}>✕ Retirer</Btn></div>
          <CodifBriqueEditeur key={sel} db={db} stade={stade} b={b} set={(p) => setB(sel, p)} autres={autresTous} /></> : <p className="help">Cliquez sur un élément du code pour le régler.</p>}
      </div>
      <div className="grid content-start gap-2"><div className="lbl">Diagramme (si… alors… sinon)</div><CodifDiagrammeVue db={db} briques={ed.briques} sel={sel} setSel={setSel} /></div>
    </div> : null}
    {ed.briques.length ? <CodifApercu db={db} stade={stade} briques={ed.briques} ap={ap} setAp={setAp} E={E} g={g} /> : null}
    <details className="rounded-md border border-line p-2" open={!!ed.dicter}><summary className="cursor-pointer text-sm font-semibold" data-codif-dicter-ouvrir="">🤖 Décrire la règle en une phrase (IA)</summary><div className="mt-2"><CodifDicter db={db} stade={stade} onBriques={(B, t) => { setEd((e) => ({ ...e, briques: B, ia: t, dicter: true })); setSel(B.length ? 0 : -1); }} /></div></details>
    <div className="flex flex-wrap gap-2"><Btn kind="primary" onClick={onEnregistrer}>{libelleOk || 'Enregistrer la règle'}</Btn><Btn onClick={onAnnuler}>Annuler</Btn></div>
  </div>);
}

/* ---------- un stade : versions, options, création ---------- */
function CodifStadeEditeur({ stade, lect }) {
  const { db, R, act, uid, confirm } = useApp(); const T = useCodifT(); const st = codifStadeDef(stade) || { label: stade }; const r = codifRegleDe(db, stade) || {}; const V = codifVersions(db, stade);
  const vNow = codifVersion(db, stade, todayISO()); const [ed, setEd] = useState(null); const [fen, setFen] = useState('');
  const nouvelle = (src, extra) => { setEd({ des: todayISO(), briques: clone((src && src.briques) || []), note: '', ...(extra || {}) }); };
  const modifier = (v) => { setEd({ id: v.id, des: v.des, briques: clone(v.briques || []), note: v.note || '' }); };
  const charger = (B, extra) => setEd((e) => ({ ...(e || { des: todayISO(), note: '' }), briques: clone(B), ...(extra || {}) }));
  const enregistrer = () => { const r1 = act((d) => codifVersionSet(d, stade, ed, { par: uid }), `Règle enregistrée : elle s’applique aux lots créés à partir du ${fmtDate(ed.des)}.`); if (r1 && r1.ok) setEd(null); };
  const defaut = async () => { const d0 = todayISO(); if (await confirm({ title: 'Revenir au code d’Œnotrack ?', body: `À partir du ${fmtDate(d0)}, les nouveaux lots de ce stade reçoivent de nouveau le code d’Œnotrack. Les lots déjà codés ne changent pas.`, ok: 'Revenir au code d’Œnotrack' })) act((d) => codifVersionSet(d, stade, { des: d0, defaut: true }, { par: uid }), 'Code d’Œnotrack rétabli pour les nouveaux lots.'); };
  const parent = st.parent && st.parent !== 'source' && st.parent !== stade ? codifStadeDef(st.parent) : null;
  return (<div className="grid gap-4" data-codif-stade={stade}>
    <div><div className="flex items-center gap-2"><span className="codif-pastille" aria-hidden="true">{codifIconeStade(stade)}</span><h4 className="text-lg font-semibold">{st.label}</h4></div>
      <div className="mt-1 flex flex-wrap items-center gap-2">{vNow ? <Chip tone="ok" data-codif-etat="regle">{`Règle en vigueur${vNow.des ? ` depuis le ${fmtDate(vNow.des)}` : ''}`}</Chip> : <Chip data-codif-etat="defaut">Code d’Œnotrack</Chip>}
        <span className="help">{vNow ? <span translate="no">{codifRegleResume(db, vNow.briques, T)}</span> : `Sans règle : ${st.defaut || 'code d’Œnotrack'}.`}</span></div>
      <p className="help">Les lots déjà codés ne sont jamais renommés.{parent ? ` Le code peut reprendre celui de l’étape précédente (${parent.label}).` : st.parent === 'source' ? ' Le code peut reprendre celui du lot d’origine (le plus important).' : ''}</p></div>
    {V.length ? <Tbl rows={V} cols={[
      { h: 'À partir du', r: (v) => <span className="num">{v.des ? fmtDate(v.des) : 'toujours'}</span> },
      { h: 'Règle', r: (v) => (v.defaut ? <i>Code d’Œnotrack</i> : <span className="text-sm" translate="no">{codifRegleResume(db, v.briques, T)}</span>) },
      { h: 'Lots codés', cls: 'num', r: (v) => codifUsage(db, stade, v.id) },
      { h: '', r: (v) => (lect ? null : <div className="flex flex-wrap gap-1">{!codifUsage(db, stade, v.id) && !v.defaut ? <Btn size="sm" onClick={() => modifier(v)}>Modifier</Btn> : null}{!v.defaut ? <Btn size="sm" onClick={() => nouvelle(v)}>Nouvelle version d’après celle-ci</Btn> : null}
        {!codifUsage(db, stade, v.id) ? <Btn size="sm" kind="ghost" onClick={() => act((d) => codifVersionDel(d, stade, v.id), 'Version retirée.')}>Retirer</Btn> : null}</div>) },
    ]} /> : null}
    {lect ? null : <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
      <Field label="Code déjà utilisé"><SI plain value={r.unicite || 'refus'} onChange={(v) => act((d) => codifRegleOptions(d, stade, { unicite: v }), 'Réglage enregistré.')} options={[{ value: 'refus', label: 'Refusé (code unique)' }, { value: 'avert', label: 'Accepté avec un avertissement' }, { value: 'aucune', label: 'Accepté sans contrôle' }]} aria-label="Code déjà utilisé" /></Field>
    </div>}
    {stade === 'vinification' && !lect ? <Group label="Proposer un nouveau code quand le lot passe au stade" help="À l’opération « Changement de stade », le nouveau code est proposé ; l’ancien reste cherchable en traçabilité."><div className="flex flex-wrap gap-3">{stadeList(db).map((s) => <Check key={s.id} checked={(r.declencheurs || []).includes(s.id)} onChange={(v) => act((d) => codifRegleOptions(d, stade, { declencheurs: v ? [...(r.declencheurs || []), s.id] : (r.declencheurs || []).filter((x) => x !== s.id) }), 'Réglage enregistré.')} label={s.label} />)}</div></Group> : null}
    {!lect && !ed ? <div className="grid gap-2" data-codif-commencer="">
      <div className="lbl">{vNow ? 'Changer la règle (nouvelle version)' : 'Créer une règle'}</div>
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
        <button type="button" className="card codif-stade-carte p-3 text-left" onClick={() => setFen('assistant')} data-codif-assistant-ouvrir=""><b>🪄 Avec l’assistant</b><span className="help block">Quelques questions simples : début du code, date, données, compteur.</span></button>
        <button type="button" className="card codif-stade-carte p-3 text-left" onClick={() => setFen('modeles')} data-codif-modeles-ouvrir=""><b>📋 D’après un modèle</b><span className="help block">Une règle toute faite à adapter.</span></button>
        <button type="button" className="card codif-stade-carte p-3 text-left" onClick={() => nouvelle(vNow)} aria-label="＋ Nouvelle règle"><b>＋ Nouvelle règle</b><span className="help block">{vNow ? 'Repartir de la règle en vigueur, élément par élément.' : 'Composer élément par élément.'}</span></button>
        <button type="button" className="card codif-stade-carte p-3 text-left" onClick={() => setFen('ia')} data-codif-ia-stade=""><b>🤖 Avec l’IA et vos documents</b><span className="help block">Décrivez la règle, joignez votre procédure : l’IA la propose, vous la relisez.</span></button>
      </div>
      {vNow ? <div><Btn onClick={defaut}>↺ Revenir au code d’Œnotrack</Btn></div> : null}
    </div> : null}
    {ed ? <CodifAtelier db={db} R={R} stade={stade} ed={ed} setEd={setEd} onEnregistrer={enregistrer} onAnnuler={() => setEd(null)} /> : null}
    {fen === 'assistant' ? <CodifAssistantSheet db={db} R={R} stade={stade} onClose={() => setFen('')} onBriques={(B) => charger(B)} /> : null}
    {fen === 'ia' ? <CodifIaStadeSheet stade={stade} onClose={() => setFen('')} /> : null}
    {fen === 'modeles' ? <CodifModelesSheet stade={stade} onClose={() => setFen('')} onBriques={(B, t, mo) => charger(B, { tablesCreees: t, ...(mo ? { modele: mo } : {}) })} /> : null}
  </div>);
}

/* ---------- barre latérale des stades (0.61.0-alpha.3 : regroupements illustrés, compteur, stade choisi surligné) ---------- */
function CodifNavItem({ actif, label, etat, onClick, attrs }) {
  return (<button type="button" className={cx('codif-nav-item', actif && 'actif')} aria-pressed={!!actif} onClick={onClick} title={etat ? (etat.startsWith('depuis') ? `Règle en vigueur ${etat}` : 'Règle en vigueur') : 'Code d’Œnotrack'} {...(attrs || {})}>
    <span className="codif-nav-nom">{label}</span>
    {etat ? <span className="codif-nav-etat ok" data-codif-nav-etat="regle">règle</span> : <span className="codif-nav-point" aria-hidden="true" />}
  </button>);
}
function CodifNavStades({ db, stade, setStade, etat, perso, opsPerso, lect }) {
  const nTot = CODIF_STADES.filter((s) => etat(s.id)).length + perso.filter((id) => etat(id)).length;
  return (<nav className="codif-nav mb-4 min-w-0 md:mb-0 md:w-72 md:shrink-0" aria-label="Stades de la codification" data-codif-stades="">
    <div className="codif-nav-tete"><span className="font-semibold">Stades</span><span className="codif-nav-compte" data-codif-nav-total="">{nTot ? `${nTot} règle(s) en vigueur` : 'Code d’Œnotrack partout'}</span></div>
    {CODIF_GROUPES.map((g) => { const S = CODIF_STADES.filter((s) => s.groupe === g.id); const n = S.filter((s) => etat(s.id)).length;
      return (<div key={g.id} className={cx('codif-nav-groupe', S.some((s) => s.id === stade) && 'ouvert')} data-codif-nav-groupe={g.id}>
        <div className="codif-nav-titre"><span className="codif-nav-icone" aria-hidden="true">{CODIF_GROUPE_ICONES[g.id] || '•'}</span><span className="lbl">{g.label}</span>{n ? <span className="codif-nav-compte" title={`${n} / ${S.length}`}>{`${n}/${S.length}`}</span> : null}</div>
        <div className="codif-nav-items">{S.map((s) => <CodifNavItem key={s.id} actif={stade === s.id} label={s.label} etat={etat(s.id)} onClick={() => setStade(s.id)} attrs={{ 'data-codif-choix-stade': s.id }} />)}</div>
      </div>); })}
    {perso.length || opsPerso.length ? <div className={cx('codif-nav-groupe', stade.startsWith('op:') && 'ouvert')} data-codif-nav-groupe="perso">
      <div className="codif-nav-titre"><span className="codif-nav-icone" aria-hidden="true">{CODIF_GROUPE_ICONES.perso}</span><span className="lbl">Opérations du catalogue</span></div>
      <div className="codif-nav-items">{perso.map((id) => <CodifNavItem key={id} actif={stade === id} label={(opDef(db, id.slice(3)) || { label: id.slice(3) }).label} etat={etat(id)} onClick={() => setStade(id)} />)}</div>
      {!lect && opsPerso.length ? <div className="mt-1"><SI plain value="" onChange={(v) => v && setStade(`op:${v}`)} options={[{ value: '', label: '＋ Règle propre à une opération…' }, ...opsPerso.map((o) => ({ value: o.id, label: o.label }))]} aria-label="Règle propre à une opération du catalogue" /></div> : null}
    </div> : null}
  </nav>);
}

/* ---------- vue d'ensemble : la chaîne des stades (0.60.0-alpha.1 : frise et cartes) ---------- */
function CodifEnsemble({ onStade }) {
  const { db, R } = useApp(); const T = useCodifT(); const G = useMemo(() => codifVueEnsemble(db, todayISO(), T), [db, T]);
  const ex = useMemo(() => { const o = {}; G.forEach((g) => g.stades.forEach((s) => { if (!s.actif) return; try { const E = codifExemples(db, R, s.id); const x = codifGenerer(db, s.id, codifCtxExemple(db, R, s.id, (E[0] || {}).value || 'fictif', todayISO(), '08:30', {})); o[s.id] = x && x.ok ? x.code : ''; } catch (e) { o[s.id] = ''; } })); return o; }, [db, R, G]);
  const n = G.reduce((a, g) => a + g.stades.filter((s) => s.actif).length, 0); const refs = useRef({});
  const aller = (id) => { const el = refs.current[id]; if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return (<div className="grid gap-4" data-codif-ensemble="">
    <CuveAutoReglage />{/* 0.64.0-alpha.1 */}
    <nav className="codif-frise" aria-label="Chaîne des stades" data-codif-frise="">{G.map((g) => { const actif = g.stades.some((s) => s.actif);
      return (<button key={g.id} type="button" className={cx('codif-frise-etape', actif && 'actif')} onClick={() => aller(g.id)} data-codif-frise-etape={g.id} aria-label={g.label}>
        <span className="codif-frise-point" aria-hidden="true">{CODIF_GROUPE_ICONES[g.id] || '🏷'}</span><span className="codif-frise-nom">{g.label}</span></button>); })}</nav>
    <p className="help">{n ? `${n} stade(s) avec une règle ; les autres gardent le code d’Œnotrack.` : 'Aucune règle : tous les lots reçoivent le code d’Œnotrack.'} Cliquez sur un stade pour régler son code.</p>
    <div className="grid gap-4">
      {G.map((g) => (<section key={g.id} ref={(el) => { refs.current[g.id] = el; }} className="grid gap-2" data-codif-groupe={g.id}>
        <div className="flex items-center gap-2"><span className="codif-pastille" aria-hidden="true">{CODIF_GROUPE_ICONES[g.id] || '🏷'}</span><div className="lbl">{g.label}</div></div>
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,260px),1fr))' }}>
          {g.stades.map((s) => (<button key={s.id} type="button" className={cx('card codif-stade-carte grid content-start gap-2 p-3 text-left', s.actif && 'codif-carte-ok')} onClick={() => onStade(s.id)} data-codif-ensemble-stade={s.id}>
            <span className="flex items-start gap-2"><span className="min-w-0 flex-1 text-sm font-semibold">{s.label}</span>{s.actif ? <Chip tone="ok">Règle</Chip> : <Chip>Œnotrack</Chip>}</span>
            {s.actif ? <><span className="codif-etiquette"><span className="codif-etiquette-l">Exemple</span><span className="disp num" translate="no">{ex[s.id] || '—'}</span></span><span className="block text-xs text-ink2" translate="no">{s.resume}</span></> : <span className="block text-xs text-ink2">Code d’Œnotrack : {s.defaut}</span>}
            {s.aVenir ? <span className="block text-xs text-warn">Nouvelle version le {fmtDate(s.aVenir)}</span> : null}
            {s.parent ? <span className="block text-xs text-ink2">↩ peut reprendre le code précédent</span> : null}
          </button>))}
        </div>
      </section>))}
    </div>
  </div>);
}

function CodifTableEditeur({ db, t, onFin }) {
  const { act, uid } = useApp(); const [x, setX] = useState(() => clone(t)); const lies = x.source && x.source !== 'libre' && x.source !== 'date' ? codifElementsListe(db, x.source) : [];
  const ligneDe = (cle) => (x.lignes || []).find((l) => String(l.cle) === String(cle));
  const setLigneCle = (e, code) => setX((y) => { const L = [...(y.lignes || [])]; const i = L.findIndex((l) => String(l.cle) === String(e.cle)); if (i >= 0) L[i] = { ...L[i], code }; else L.push({ cle: e.cle, libelle: e.libelle, code }); return { ...y, lignes: L }; });
  const setL = (i, p) => setX((y) => ({ ...y, lignes: y.lignes.map((l, k) => (k === i ? { ...l, ...p } : l)) }));
  const autres = (x.lignes || []).map((l, i) => ({ l, i })).filter(({ l }) => !lies.some((e) => String(e.cle) === String(l.cle)));
  const def = CODIF_VARS.find((v) => v.id === x.source) || {};
  return (<div className="card grid gap-3 p-3" data-codif-table-ed="">
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
      <Field label="Nom de la table"><TI value={x.nom || ''} onChange={(v) => setX({ ...x, nom: v })} placeholder="ex. Cuvée, Marque, Format" aria-label="Nom de la table" /></Field>
      <Field label="Valeurs" help={x.source === 'libre' ? 'Choisies à la saisie de l’opération (marque, cuvée, bouchon…).' : 'Lues dans la base, traduites en codes.'}><SI plain value={x.source || 'libre'} onChange={(v) => setX({ ...x, source: v, lignes: [] })} options={[{ value: 'libre', label: 'À choisir à la saisie' }, { value: 'date', label: 'Années, mois ou jours (date)' }, ...CODIF_VARS.filter((v) => v.liste || ['dosage', 'format', 'marc'].includes(v.id)).map((v) => ({ value: v.id, label: `Donnée : ${v.label}` }))]} aria-label="Source des valeurs" /></Field>
    </div>
    {lies.length ? <div className="tblwrap"><table className="tbl"><thead><tr><th>Valeur de la base</th><th>Code</th></tr></thead><tbody>{lies.map((e) => <tr key={e.cle}><td translate="no">{e.libelle}</td><td><TI value={(ligneDe(e.cle) || {}).code || ''} onChange={(v) => setLigneCle(e, v)} placeholder={e.court || ''} aria-label={`Code de ${e.libelle}`} /></td></tr>)}</tbody></table></div> : null}
    {def.ensemble ? <p className="help">Pour une combinaison (ex. Chardonnay + Pinot noir → CP), ajoutez une ligne dont la valeur est la liste des identifiants séparés par « + » ; à défaut, les codes de chaque valeur se suivent.</p> : null}
    <div className="grid gap-2">
      {autres.length ? <div className="lbl">{x.source === 'libre' ? 'Valeurs proposées à la saisie' : lies.length ? 'Autres valeurs (combinaisons…)' : 'Correspondances'}</div> : null}
      {autres.map(({ l, i }) => (<div key={i} className="flex flex-wrap items-end gap-2">
        {x.source !== 'libre' ? <Field label="Valeur"><TI value={l.cle || ''} onChange={(v) => setL(i, { cle: v })} placeholder={x.source === 'date' ? 'ex. 2026' : 'ex. chard+pn'} aria-label="Valeur d’origine" /></Field> : null}
        <Field label="Libellé"><TI value={l.libelle || ''} onChange={(v) => setL(i, { libelle: v })} placeholder="ex. Brut Gold" aria-label="Libellé" /></Field>
        <Field label="Code"><TI value={l.code || ''} onChange={(v) => setL(i, { code: v })} placeholder="ex. GO" aria-label="Code" /></Field>
        <Btn size="sm" kind="ghost" onClick={() => setX({ ...x, lignes: x.lignes.filter((y, k) => k !== i) })} aria-label="Retirer la ligne">✕</Btn></div>))}
      <div><Btn size="sm" onClick={() => setX({ ...x, lignes: [...(x.lignes || []), { cle: '', libelle: '', code: '' }] })}>＋ Ligne</Btn></div>
    </div>
    <div className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => { const r = act((d) => codifTableSet(d, x, { par: uid }), 'Table enregistrée.'); if (r && r.ok) onFin(r.id); }}>Enregistrer la table</Btn><Btn onClick={() => onFin(null)}>Annuler</Btn></div>
  </div>);
}
function CodifTablesView({ lect }) {
  const { db } = useApp(); const ask = useRetirer(); const [ed, setEd] = useState(null); const T = codifTables(db);
  if (ed) return <CodifTableEditeur db={db} t={ed} onFin={() => setEd(null)} />;
  return (<div className="grid gap-3" data-codif-tables="">
    <p className="help">Tables de correspondance : une valeur (cépage, revendication, cuvée choisie à la saisie, année…) devient un code. Toutes sont à vous : nommez-les et remplissez-les librement. Elles se créent aussi directement depuis un élément de la règle (« ＋ Créer une table »).</p>
    <Tbl rows={T} empty="Aucune table." cols={[{ h: 'Table', r: (t) => <b translate="no">{t.nom}</b> }, { h: 'Valeurs', r: (t) => (t.source === 'libre' ? 'À choisir à la saisie' : t.source === 'date' ? 'Date' : (CODIF_VARS.find((v) => v.id === t.source) || {}).label || t.source) },
      { h: 'Lignes', cls: 'num', r: (t) => (t.lignes || []).length }, { h: 'Utilisée par', r: (t) => codifTableUsages(db, t.id).map((s) => (codifStadeDef(s) || { label: s }).label).join(', ') || '—' },
      { h: '', r: (t) => (lect ? null : <div className="flex gap-1"><Btn size="sm" onClick={() => setEd(t)}>Modifier</Btn><Btn size="sm" kind="ghost" onClick={() => ask(`Retirer la table « ${t.nom} » ?`, (d) => codifTableDel(d, t.id), 'Table retirée.')}>Retirer</Btn></div>) }]} />
    {lect ? null : <div><Btn kind="primary" onClick={() => setEd({ nom: '', source: 'libre', lignes: [] })}>＋ Nouvelle table</Btn></div>}
  </div>);
}

function CodifImportExport({ lect }) {
  const { db, act, toast, uid } = useApp(); const verifier = useGarde(); const ref = useRef(null); const [des, setDes] = useState(todayISO());
  const exporter = async () => { const nom = `codification-lots-${todayISO()}.json`; const r = await saveFile(nom, new Blob([JSON.stringify(codifExporter(db), null, 2)], { type: 'application/json' }), 'application/json'); if (r && r.ok) toast(`Codification exportée : ${nom}.`); };
  const onFile = async (e) => { const f0 = e.target.files && e.target.files[0]; e.target.value = ''; if (!f0) return; const [f] = await verifier([f0], 'codification'); if (!f) return; let t; try { t = await lectureFichier(f); } catch (er) { toast('Lecture du fichier impossible.', 'bad'); return; }
    const r = act((d) => codifImporter(d, t, { des, par: uid }), null); if (r && r.ok) toast(`Codification importée : ${r.regles} règle(s), ${r.tables} table(s), à partir du ${fmtDate(des)}.${(r.avert || []).length ? ` ${r.avert.join(' ')}` : ''}`); };
  return (<div className="flex flex-wrap items-end gap-2" data-codif-import="">
    <Btn onClick={exporter}>⬇ Exporter la codification</Btn>
    {lect ? null : <><Field label="Règles importées valables à partir du"><DI value={des} onChange={setDes} aria-label="Date d’effet de l’import" /></Field><Btn onClick={() => ref.current && ref.current.click()}>⬆ Importer une codification…</Btn><input ref={ref} type="file" accept=".json,application/json" className="hidden" onChange={onFile} aria-label="Fichier de codification" /></>}
  </div>);
}


function CodificationView() {
  const { db } = useApp(); const lect = useLectureSeule('params'); const [vue, setVue] = useState('ensemble'); const [stade, setStade] = useState('marc');
  const tel = useTel(); const lg = useLangue(); const trG = (t) => (lg !== 'fr' ? traduire(t, lg) : t); // 0.58.0-alpha.2 : stades en liste déroulante au téléphone
  const perso = (db.codifRegles || []).filter((r) => r && String(r.id).startsWith('op:')).map((r) => r.id);
  const opsPerso = opList(db).filter((o) => o && o.id !== o.base && ['pressurage', 'entree_mout', 'assemblage', 'tirage', 'degorgement', 'reprise', 'preparation', 'etape'].includes(o.base) && !perso.includes(`op:${o.id}`));
  const etat = (id) => { const v = codifVersion(db, id, todayISO()); return v ? `depuis le ${fmtDate(v.des || '')}`.replace('depuis le —', 'en vigueur') : ''; };
  const nav = useMemo(() => ({ allerTables: () => setVue('tables') }), []);
  const ouvrir = (id) => { setStade(id); setVue('regles'); };
  return (<CodifNav.Provider value={nav}><div data-codification="">
    <Sec className="codif-sec" title="🏷 Codification des lots" right={<CodifImportExport lect={lect} />}>
      <Aide id="codification-059" resume="Composez le code de vos lots, stade par stade ; sans règle, le code d’Œnotrack reste.">
        <p>Un code se compose d’éléments mis bout à bout : texte fixe, séparateur, date (chiffres, code champenois, lettres ou table), millésime, compteur, donnée du lot (cépage, cru, n° interne du partenaire…), choix fait à la saisie, reprise du code de l’étape précédente, et « Selon… » pour écrire autre chose selon une condition.</p>
        <p>Pour commencer : l’assistant (quelques questions), un modèle, ou élément par élément dans l’atelier. Une règle vaut à partir de sa date : les lots déjà codés ne changent jamais. À la saisie, le code proposé reste modifiable pour ce lot seulement.</p>
      </Aide>
      <SubNav value={vue} onChange={setVue} items={[{ id: 'ensemble', label: 'Vue d’ensemble' }, { id: 'regles', label: 'Règles par stade' }, ...(lect ? [] : [{ id: 'ia', label: '🤖 Assistant IA & chaînes types' }]), { id: 'tables', label: 'Tables de correspondance' }]} />
      {vue === 'tables' ? <CodifTablesView lect={lect} /> : vue === 'ia' && !lect ? <CodifIaVue /> : vue === 'ensemble' ? <CodifEnsemble onStade={ouvrir} /> : (
        <div className="md:flex md:items-start md:gap-4">
          {tel ? <div className="mb-4 grid gap-2" data-codif-stades="" data-codif-stades-liste="">
            <Field label="Stade"><select className="inp" value={stade} onChange={(e) => setStade(e.target.value)} aria-label="Stade de la codification" data-codif-stade-select="">
              {CODIF_GROUPES.map((g) => <optgroup key={g.id} label={trG(g.label)}>{CODIF_STADES.filter((x) => x.groupe === g.id).map((x) => <option key={x.id} value={x.id}>{`${x.label}${etat(x.id) ? ' ●' : ''}`}</option>)}</optgroup>)}
              {perso.length ? <optgroup label={trG('Opérations du catalogue')}>{perso.map((id) => <option key={id} value={id}>{(opDef(db, id.slice(3)) || { label: id.slice(3) }).label}</option>)}</optgroup> : null}
              {stade.startsWith('op:') && !perso.includes(stade) ? <option value={stade}>{(opDef(db, stade.slice(3)) || { label: stade.slice(3) }).label}</option> : null}
            </select></Field>
            {!lect && opsPerso.length ? <SI plain value="" onChange={(v) => v && setStade(`op:${v}`)} options={[{ value: '', label: '＋ Règle propre à une opération…' }, ...opsPerso.map((o) => ({ value: o.id, label: o.label }))]} aria-label="Règle propre à une opération du catalogue" /> : null}
          </div> : <CodifNavStades db={db} stade={stade} setStade={setStade} etat={etat} perso={perso} opsPerso={opsPerso} lect={lect} />}
          <div className="min-w-0 flex-1"><CodifStadeEditeur key={stade} stade={stade} lect={lect} /></div>
        </div>)}
    </Sec>
  </div></CodifNav.Provider>);
}
