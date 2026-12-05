/* ============ ÉDITEURS DU PLAN DE NETTOYAGE : FRÉQUENCES STRUCTURÉES ET ENCADRÉS (0.77.0-alpha.1) ============
   Choix validés : plus de fréquence en texte libre — un type choisi dans les cinq typologies (HYG_FREQS, 16cd), ses paramètres, une
   précision facultative (≤ 120 caractères, imprimée entre parenthèses) ; une fréquence convertie d'un ancien texte reste « à vérifier »
   jusqu'à ce qu'elle soit modifiée ou confirmée. Encadrés imprimés sous le mode opératoire (Bio / Demeter, sécurité, interdiction). */
const hygFreqValeur = (f) => (f.type === 'moment' ? `m:${f.momentId || ''}` : f.type === 'perso' ? `p:${f.regleId || ''}` : f.type);
function FreqParams({ f, i, set }) {
  const { db } = useApp(); const n = (k, w, lab) => <input className="inp num" style={{ width: w }} inputMode="numeric" value={f[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} aria-label={`${lab} ${i + 1}`} data-champ={`frequences.${i}.${k}`} />; // 0.78.0-alpha.2 : erreur sous le champ
  const t = f.type; const ops = Array.isArray(f.ops) ? f.ops : [];
  return <>
    {t === 'periodique' ? <><span className="text-sm">tous les</span>{n('jours', 70, 'Nombre de jours')}<span className="text-sm">jours</span></> : null}
    {t === 'quinzaine' ? <><SI plain value={String(f.jour ?? 5)} onChange={(v) => set({ jour: Number(v) })} options={[{ value: '0', label: 'sans jour fixe' }, ...HYG_FREQ_JOURS.map(([v, l]) => ({ value: String(v), label: `1 ${l} sur 2` }))]} aria-label={`Jour du créneau ${i + 1}`} style={{ width: 'auto' }} />
      {f.jour !== 0 ? <><input className="inp num" style={{ width: 76 }} value={f.debut || ''} onChange={(e) => set({ debut: e.target.value })} placeholder="13:30" aria-label={`Début du créneau ${i + 1}`} data-champ={`frequences.${i}.debut`} /><span className="text-sm">–</span><input className="inp num" style={{ width: 76 }} value={f.fin || ''} onChange={(e) => set({ fin: e.target.value })} placeholder="16:00" aria-label={`Fin du créneau ${i + 1}`} /></> : null}</> : null}
    {t === 'rotation' ? <><span className="text-sm">toutes les</span>{n('semaines', 60, 'Semaines de la rotation')}<span className="text-sm">semaines par zone, au plus</span>{n('maxSemaines', 60, 'Semaines en mode dégradé')}<span className="text-sm">semaines en mode dégradé</span></> : null}
    {t === 'mensuel' ? <><span className="text-sm">tous les</span>{n('min', 54, 'Mois au plus tôt')}<span className="text-sm">à</span>{n('max', 54, 'Mois au plus tard')}<span className="text-sm">mois</span></> : null}
    {t === 'apresTransfert' ? <><span className="text-sm">en retard après</span>{n('delai', 56, 'Délai en jours')}<span className="text-sm">jour(s)</span></> : null}
    {t === 'avantRemplissage' ? <><span className="text-sm">si le dernier passage a plus de</span>{n('heures', 60, 'Heures')}<span className="text-sm">h</span></> : null}
    {t === 'cols' ? <><span className="text-sm">tous les</span>{n('cols', 96, 'Nombre de cols')}<span className="text-sm">cols</span><SI plain value={f.source || 'degorgement'} onChange={(v) => set({ source: v })} options={HYG_FREQ_COLS_SOURCES.map(([v, l]) => ({ value: v, label: l }))} aria-label={`Cols comptés ${i + 1}`} style={{ width: 'auto' }} /></> : null}
    {t === 'apresOp' ? <span className="flex flex-wrap items-center gap-1.5" data-champ={`frequences.${i}.ops`}>{ops.map((id) => <Chip key={id} className="gap-1"><span>{lbl(db, 'operations', id) || id}</span><button type="button" className="opacity-70" onClick={() => set({ ops: ops.filter((x) => x !== id) })} aria-label={`Retirer l’opération ${lbl(db, 'operations', id) || id}`}>✕</button></Chip>)}
      <SI plain value="" placeholder="＋ Opération…" onChange={(v) => v && set({ ops: uniq([...ops, v]) })} options={((db.lists && db.lists.operations) || []).filter((o) => o && !o.interne && !o.masque && !ops.includes(o.id)).map((o) => ({ value: o.id, label: o.label }))} aria-label={`Ajouter une opération ${i + 1}`} style={{ width: 'auto', maxWidth: 240 }} /></span> : null}
    {t === 'changementRevendication' ? <RevVersChoix vers={f.vers || []} onChange={(v) => set({ vers: v })} i={i} champ={`frequences.${i}.vers`} /> : null}
    {t === 'perso' ? <FreqRegleResume f={f} i={i} /> : null}
    {HYG_FREQ_VENDANGES.includes(t) ? <Check checked={t === 'quotidien' ? f.vendanges !== false : !!f.vendanges} onChange={(v) => set({ vendanges: v })} label={t === 'quotidien' ? 'chaque soir en vendanges seulement' : 'pendant les vendanges seulement'} /> : null}
    {HYG_FREQ_VIDE.includes(t) ? <Check checked={!!f.siVide} onChange={(v) => set({ siVide: v })} label="contenant vide seulement" /> : null}
  </>;
}
// 0.78.0-alpha.1 : règle de l'exploitation choisie — phrase en clair, modification de la règle (toutes ses lignes suivent)
function FreqRegleResume({ f, i }) {
  const { db } = useApp(); const [ed, setEd] = useState(false); const r = hygRegleDe(db, f.regleId);
  return <span className="flex flex-wrap items-center gap-2" data-frequence-regle={i}>{r ? <span className="text-sm text-ink2">{hygReglePhrase(r, db)}</span> : <span className="text-sm text-bad">Règle introuvable : choisissez une autre fréquence.</span>}
    {r && r.actif === false ? <Chip>désactivée</Chip> : null}{r ? <Btn size="sm" onClick={() => setEd(true)} data-frequence-regle-modifier={i}>✎ Modifier la règle</Btn> : null}
    {ed ? <RegleFrequenceForm id={r.id} onClose={() => setEd(false)} /> : null}</span>;
}
// 0.78.0-alpha.2 (audit F03, F06, F10) : cibleType et enregistrer de la ligne — une fréquence qui ne peut rien calculer pour cette cible
// (ou une ligne sans trace attendue) est montrée « consigne pour cette cible » avec la raison, plus « alerte »
function FrequencesEditeur({ F, onChange, cibleType, enregistrer }) {
  const { db } = useApp(); const L = Array.isArray(F) ? F : []; const [creer, setCreer] = useState(null); // 0.78.0-alpha.1 : règle créée depuis une ligne
  const RG = reglesFrequence(db);
  const maj = (i, patch) => onChange(L.map((f, k) => { if (k !== i) return f; const o = { ...f, ...patch }; delete o.aVerifier; return o; })); // une fréquence modifiée est vérifiée
  const choisir = (i, v) => { if (v === '+regle') { setCreer({ i }); return; } if (v.startsWith('p:')) { const r = hygRegleDe(db, v.slice(2)); onChange(L.map((f, k) => (k === i ? { type: 'perso', regleId: v.slice(2), nom: r ? r.nom : '', ...(f.precision ? { precision: f.precision } : {}) } : f))); return; } if (v.startsWith('m:')) { const mm = HYG_MOMENTS.find((x) => x[0] === v.slice(2)); onChange(L.map((f, k) => (k === i ? { type: 'moment', momentId: v.slice(2), texte: mm ? mm[1] : '', ...(f.precision ? { precision: f.precision } : {}) } : f))); } else onChange(L.map((f, k) => (k === i ? { ...hygFreqVide(v), ...(f.precision ? { precision: f.precision } : {}) } : f))); };
  const groupes = HYG_FREQ_TYPOS.map(([ty, tl]) => ({ ty, tl, L: HYG_FREQS.filter((x) => x[1] === ty && x[0] !== 'moment').map((x) => (x[0] === 'changementRevendication' ? [x[0], x[1], hygRevLibelle()] : x)) }));
  return (
    <div className="space-y-2" data-frequences="">
      {L.map((f, i) => (
        <div key={i} className="rounded border border-line p-2" data-frequence={i} data-frequence-type={f.type}>
          <div className="flex flex-wrap items-center gap-2" data-champ={`frequences.${i}.type`}>
            <select className="inp" style={{ width: 'auto', maxWidth: '100%' }} value={hygFreqValeur(f)} onChange={(e) => choisir(i, e.target.value)} aria-label={`Fréquence ${i + 1}`} data-frequence-choix={i}>
              {groupes.map((g) => <optgroup key={g.ty} label={LANGUE === 'fr' ? g.tl : traduire(g.tl)}>{g.L.map((x) => <option key={x[0]} value={x[0]}>{x[2]}</option>)}{g.ty === 'conditionnelle' ? hygOpts(HYG_MOMENTS, f.momentId).map((o) => <option key={`m:${o.value}`} value={`m:${o.value}`} translate="no">{o.label}</option>) : null}</optgroup>)}
              <optgroup label={LANGUE === 'fr' ? 'Règles de l’exploitation' : traduire('Règles de l’exploitation')}>{RG.filter((r) => r.actif !== false || r.id === f.regleId).map((r) => <option key={r.id} value={`p:${r.id}`} translate="no">{r.nom}</option>)}
                {f.type === 'perso' && !hygRegleDe(db, f.regleId) ? <option value={`p:${f.regleId || ''}`} translate="no">{f.nom || f.regleId}</option> : null}<option value="+regle">＋ Créer une règle…</option></optgroup>
            </select>
            {(() => { const al = hygFreqAlerteDe(f, db); const sc = al ? (enregistrer === false ? 'Ligne sans trace attendue au journal : aucune alerte.' : hygFreqSansCalcul(db, f, cibleType)) : ''; return sc
              ? <Chip title={sc} data-frequence-alerte="non" data-frequence-sans-calcul={i}>consigne pour cette cible</Chip>
              : <Chip tone={f.type && hygFreqTypoDe(f, db) === 'critique' ? 'bad' : al ? 'info' : undefined} title={al ? 'Tâche et alerte calculées par Œnotrack' : 'Consigne, sans alerte'} data-frequence-alerte={al ? 'oui' : 'non'}>{al ? 'alerte' : 'consigne'}</Chip>; })()}
            {f.aVerifier ? <><Chip tone="warn" data-frequence-a-verifier={i}>converti d’un texte, à vérifier</Chip><Btn size="sm" onClick={() => maj(i, {})} data-frequence-verifiee={i}>✓ Vérifiée</Btn></> : null}
            <Btn size="sm" kind="danger" className="ml-auto" onClick={() => onChange(L.filter((_, k) => k !== i))} aria-label={`Retirer la fréquence ${i + 1}`}>✕</Btn>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2"><FreqParams f={f} i={i} set={(p) => maj(i, p)} />
            <input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} maxLength={HYG_FREQ_PRECISION_MAX} value={f.precision || ''} onChange={(e) => maj(i, { precision: e.target.value })} placeholder={f.type === 'autre' ? 'condition (obligatoire)' : 'précision facultative, imprimée entre parenthèses'} aria-label={`Précision de la fréquence ${i + 1}`} data-champ={`frequences.${i}.precision`} data-frequence-precision={i} /></div>
          <div className="help mt-1" data-frequence-libelle={i}><span>Imprimé : </span><span>{hygFreqLibelle(f, db)}</span></div>
          {(() => { const sc = hygFreqAlerteDe(f, db) && enregistrer !== false ? hygFreqSansCalcul(db, f, cibleType) : ''; return sc ? <div className="help mt-1 text-warn" data-frequence-raison={i}>{sc}</div> : null; })()}
        </div>))}
      <Btn size="sm" onClick={() => onChange([...L, hygFreqVide('finSemaine')])} data-frequence-ajouter="">＋ Ajouter une fréquence</Btn>
      {creer ? <RegleFrequenceForm onClose={() => setCreer(null)} onCree={(id) => onChange(L.map((f, k) => (k === creer.i ? { type: 'perso', regleId: id, ...(f.precision ? { precision: f.precision } : {}) } : f)))} /> : null}
    </div>
  );
}
function EncadresEditeur({ L, onChange }) {
  const E = Array.isArray(L) ? L : []; const maj = (i, p) => onChange(E.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <div className="space-y-2" data-encadres="">
      {E.map((x, i) => (
        <div key={i} className="flex flex-wrap items-start gap-2" data-encadre={i}>
          <SI plain value={x.type || 'securite'} onChange={(v) => maj(i, { type: v })} options={PLAN_ENCADRES.map(([v, l]) => ({ value: v, label: l }))} aria-label={`Type de l’encadré ${i + 1}`} style={{ width: 'auto' }} />
          <input className="inp" style={{ width: 200 }} maxLength={60} value={x.titre || ''} onChange={(e) => maj(i, { titre: e.target.value })} placeholder={planEncadreTitre({ type: x.type })} aria-label={`Titre de l’encadré ${i + 1}`} />
          <textarea className="inp min-w-0 flex-1" rows={2} style={{ minWidth: 220 }} maxLength={400} value={x.texte || ''} onChange={(e) => maj(i, { texte: e.target.value })} placeholder="ex. vérifier l’homologation du produit pour la revendication Bio" aria-label={`Texte de l’encadré ${i + 1}`} />
          <Btn size="sm" kind="danger" onClick={() => onChange(E.filter((_, k) => k !== i))} aria-label={`Retirer l’encadré ${i + 1}`}>✕</Btn>
        </div>))}
      {E.length < PLAN_ENCADRES_MAX ? <Btn size="sm" onClick={() => onChange([...E, { type: 'bio', titre: '', texte: '' }])} data-encadre-ajouter="">＋ Ajouter un encadré</Btn> : null}
      <div className="help">Imprimé sous le mode opératoire dans les fiches de nettoyage. Un encadré sans texte n’est pas gardé.</div>
    </div>
  );
}
