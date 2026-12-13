/* ============ MISE EN BOUTEILLE › ⚙ RÉGLAGES : conditionnements (0.104.0-alpha.1 — audit des opérations, lot 6, seconde partie) ============
   Bouteilles, bag-in-box, fûts et kegs proposés à la mise : chacun se masque ou se réaffiche ; l'exploitation ajoute les siens (nom,
   contenance, genre). Un conditionnement déjà utilisé garde sa contenance et se masque au lieu de se supprimer. Moteur : 16wba. */
function ConditionnementForm({ id, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const old = id ? conditionnementsListe(db).find((x) => x.id === id) : null;
  const [f, setF] = useState(() => (old ? { label: old.label || '', L: String(old.L).replace('.', ','), genre: old.genre || 'autre' } : { label: '', L: '', genre: 'bib' })); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => { const r = act((d) => conditionnementSave(d, f, id || null, uid), old ? 'Conditionnement modifié.' : 'Conditionnement ajouté : il est proposé dans le formulaire de mise.'); if (r && r.ok) onClose(); return r; };
  const apercu = String(f.label || '').trim() && num(f.L) > 0 ? conditionnementLabel(f.label, num(f.L)) : '';
  return (<FormSheet title={old ? 'Modifier le conditionnement' : 'Nouveau conditionnement'} sub="Proposé dans le formulaire de mise, à côté des bouteilles." onClose={onClose} onSave={save}>
    <div className="grid gap-3" data-conditionnement-form="">
      <Field label="Nom" champ="label" help="Sans la contenance : elle est ajoutée au nom."><TI value={f.label} onChange={(v) => set('label', v)} placeholder="ex. Cubi, Keg inox, Bonbonne" aria-label="Nom du conditionnement" /></Field>
      <G><Field label="Contenance (litres)" champ="L"><NI value={f.L} onChange={(v) => set('L', v)} placeholder="ex. 5" aria-label="Contenance du conditionnement" /></Field>
        <Field label="Genre" champ="genre"><SI plain value={f.genre} onChange={(v) => set('genre', v)} options={CONDITIONNEMENT_GENRES.map((g) => ({ value: g.id, label: g.label }))} aria-label="Genre du conditionnement" /></Field></G>
      {apercu ? <p className="text-sm text-ink2" data-conditionnement-apercu="">{'Affiché : '}<b translate="no">{apercu}</b></p> : null}
    </div>
  </FormSheet>);
}
function ConditionnementsReglages() {
  const { db, act, confirm } = useApp(); const lect = useLectureSeule('mise'); const [form, setForm] = useState(null); const suppr = useSupprimer();
  const C = conditionnements(db); const usage = (id) => conditionnementUsage(db, id);
  const G0 = CONDITIONNEMENT_GENRES.map((g) => ({ g, L: C.filter((c) => c.genre === g.id) })).filter((x) => x.L.length);
  const masquer = (c) => act((d) => conditionnementMasquer(d, c.id, !c.masque), c.masque ? 'Conditionnement de nouveau proposé.' : 'Conditionnement masqué : il n’est plus proposé, les mises saisies le gardent.');
  return (<div data-conditionnements={C.length}>
    <Sec title="Conditionnements de la mise" right={lect ? null : <Btn kind="primary" onClick={() => setForm({})} data-conditionnement-nouveau="">＋ Conditionnement</Btn>}>
      <Aide id="conditionnements" resume="Bouteilles, bag-in-box, fûts et kegs proposés dans le formulaire de mise">
        Chaque mise compte ses unités par conditionnement : les volumes, le lot fini, l’habillage et la DRM suivent la contenance. Masquez ceux que vous n’utilisez pas ; ajoutez les vôtres avec leur contenance. Un conditionnement déjà utilisé garde sa contenance : il se masque au lieu de se supprimer.
      </Aide>
      {G0.map(({ g, L }) => (<div key={g.id} className="mt-3" data-conditionnements-genre={g.id}>
        <div className="lbl">{g.label}</div>
        <Tbl rows={L} cartes={false} rowProps={(c) => ({ 'data-conditionnement': c.id, 'data-masque': c.masque ? 'oui' : 'non' })} cols={[
          { h: 'Conditionnement', r: (c) => <span className={cx(c.masque && 'estompe')} translate={c.perso ? 'no' : undefined}>{c.label}</span> },
          { h: 'Contenance', cls: 'r', r: (c) => <span className="num">{conditionnementContenance(c.L)}</span> },
          { h: 'Origine', r: (c) => (c.perso ? <Chip tone="info">ajouté par l’exploitation</Chip> : <span className="text-ink2 text-sm">d’origine</span>) },
          { h: 'Utilisé', cls: 'r', r: (c) => <span className="num">{fmt(usage(c.id))}</span> },
          { h: '', r: (c) => (lect ? null : <div className="flex flex-wrap justify-end gap-1">
            {c.id === 'bouteille' ? null : <Btn size="sm" onClick={() => masquer(c)} data-conditionnement-masquer={c.id}>{c.masque ? 'Réafficher' : 'Masquer'}</Btn>}
            {c.perso ? <LigneActions titre={c.label} onModifier={() => setForm({ id: c.id })} onSupprimer={usage(c.id) ? undefined : () => suppr(`Supprimer « ${c.label} » ?`, (d) => conditionnementDelete(d, c.id), 'Conditionnement supprimé.')} /> : null}</div>) }]} />
      </div>))}
      <p className="help mt-3">Un format masqué ici n’est plus proposé à la mise en bouteille ; les Tirages gardent tous leurs formats.</p>
    </Sec>
    {form ? <ConditionnementForm id={form.id} onClose={() => setForm(null)} /> : null}
  </div>);
}
