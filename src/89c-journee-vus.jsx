/* ============ MA JOURNÉE : « VU », ÉCARTÉS ET VUS, FILTRE PAR LIEU, IMPRESSION (0.178.0-alpha.1) ============
   Moteur : 16jja-journee-vus.js. Repris par « Ma journée » (89b) et Hygiène › « À faire » (66c). */
const JOURNEE_SORTES_LIBELLES = { prevision: 'Opération à réaliser', groupe: 'Opération à réaliser', releve: 'Relevé de fermentation', ouillage: 'Ouillage', tache: 'Hygiène et maintenance', retour: 'Matériel à rendre ou à récupérer', echantillon: 'Échantillon à envoyer', resultat: 'Résultat en attente', stock: 'Stock d’hygiène', nsf: 'Certificat NSF' };
// droit d'écrire dans l'un des modules de la ligne (même règle que le contrôle des droits, 34-acces)
function useJourneeDroit() { const L = { ops: useLectureSeule('ops'), previsions: useLectureSeule('previsions'), hygiene: useLectureSeule('hygiene'), equipements: useLectureSeule('equipements'), analyses: useLectureSeule('analyses'), cuverie: useLectureSeule('cuverie') }; return (cle) => journeeCleModules(cle).some((m) => !L[m]); }
// marquer « vu » : message avec la date de retour quand il n'y a qu'une ligne ; taches : clés de tâches de « À faire »
function useJourneeVu({ visibles, taches } = {}) {
  const { act, uid, moi, toast } = useApp();
  return (cles) => {
    const r = act((d) => journeeVoir(d, cles, { par: uid || moi || '', taches: !!taches, voir: visibles ? (m) => visibles.includes(m) : undefined }), null); if (!r || !r.ok) return r;
    toast(r.refus ? `${r.n} ligne(s) marquée(s) « vu » ; ${r.refus} non-conformité(s) laissée(s) : elles demandent une raison.` : `${r.n} ligne(s) marquée(s) « vu » : de retour à la prochaine échéance.`); return r;
  };
}
const BoutonVu = ({ cle, onVu }) => <Btn size="sm" kind="ghost" onClick={() => onVu([cle])} title="Cacher cette ligne jusqu’à la prochaine échéance, sans raison à donner" data-journee-vu={cle}>👁 Vu</Btn>;
// choix d'un lieu : seulement quand les lignes montrées en ont au moins deux
function JourneeLieuFiltre({ options, value, onChange }) {
  if (!options.length) return null; const G = JOURNEE_LIEU_GROUPES;
  return <span data-journee-lieu={value || 'tous'}><SI value={value} onChange={onChange} placeholder="Tous les lieux" style={{ width: 'auto', maxWidth: 260 }} options={options.map((o) => ({ value: o.value, label: o.label, group: (G.find((g) => g[0] === o.groupe) || [])[1] }))} aria-label="Lieu" /></span>;
}

/* ---------- textes d'une ligne (rubriques nouvelles, impression) : { titre, donnee (titre = donnée de la cave), detail } ---------- */
function journeeTextes(db, R, l) {
  const jours = (n) => (n > 0 ? `il y a ${n} jour(s)` : 'aujourd’hui');
  if (l.sorte === 'prevision' || l.sorte === 'groupe') { const p = (db.previsions || []).find((x) => x && x.id === (l.prevId || l.prevIds[0])) || {}; return { titre: l.sorte === 'groupe' ? `${groupeLibelle(db, p) || opNom(p)} · ${l.prevIds.length} opérations` : opNom(p), detail: [p.resume ? <PrevResume p={p} /> : '', `prévue le ${fmtDate(l.date)}`].filter(Boolean) }; }
  if (l.sorte === 'tache') return { titre: l.tache.msg, detail: [l.tache.echeance && l.tache.etat !== 'nonconforme' ? `échéance ${fmtDate(l.tache.echeance)}` : ''].filter(Boolean) };
  if (l.sorte === 'releve') return { titre: journeeObjet(db, R, l), donnee: true, detail: [!l.dernier ? 'Aucun relevé de densité' : l.dernier.densite != null ? `Dernier relevé le ${fmtDate(l.dernier.date)} : densité ${fmt(l.dernier.densite, 3)}` : `Dernier relevé le ${fmtDate(l.dernier.date)}`] };
  if (l.sorte === 'ouillage') return { titre: journeeObjet(db, R, l), donnee: true, detail: [l.depuis ? `Dernier ouillage ou remplissage le ${fmtDate(l.depuis)} (il y a ${l.jours} jour(s))` : 'Aucun ouillage ni remplissage enregistré'] };
  if (l.sorte === 'echantillon') { const e = echDe(db, l.echId) || {}; return { titre: journeeObjet(db, R, l), donnee: true, detail: [`Prélevé le ${fmtDate(l.date)}`, jours(l.age), e.demandes ? `Analyses demandées : ${e.demandes}` : ''].filter(Boolean) }; }
  if (l.sorte === 'resultat') { const e = echDe(db, l.echId) || {}; return { titre: journeeObjet(db, R, l), donnee: true, detail: [`Envoyé le ${fmtDate(l.date)}`, jours(l.age), e.commande ? `commande n° ${e.commande}` : '', e.labo || ''].filter(Boolean) }; }
  if (l.sorte === 'stock') { const p = hygDef(db, l.produitId); return { titre: p ? hygNomAffiche(p) : '', donnee: true, detail: [l.negatif ? 'Stock négatif : à recompter' : l.bas ? 'Stock bas' : '', `en stock : ${fmt(l.stock)} ${(p && p.unite) || ''}`.trim(), l.perimes.length ? `lot(s) périmé(s) : ${l.perimes.join(', ')}` : '', l.bientot.length ? `lot(s) périmé(s) dans moins de 30 jours : ${l.bientot.join(', ')}` : ''].filter(Boolean) }; }
  if (l.sorte === 'retour') return { titre: journeeObjet(db, R, l), donnee: true, detail: [l.sens === 'donne' ? `à récupérer le ${fmtDate(l.date)}` : `à rendre le ${fmtDate(l.date)}`] }; // 0.199.0-alpha.1
  return { titre: journeeObjet(db, R, l), donnee: true, detail: [l.texte || ''].filter(Boolean) };
}
// phrases d'une ligne séparées par « · », chacune dans son élément (traduite seule)
const JourneeDetail = ({ L }) => <>{L.map((t, i) => <Fragment key={i}>{i ? ' · ' : ''}<span>{t}</span></Fragment>)}</>;

/* ---------- « Écartés et vus » ---------- */
function JourneeEcartsSheet({ onClose }) {
  const { db, act } = useApp(); const droit = useJourneeDroit(); const L = useMemo(() => journeeEcartsListe(db, todayISO()), [db]); const [genre, setGenre] = useState('');
  const vues = L.filter((x) => !genre || x.genre === genre); const qui = (id) => (id ? utilisateurNom(db, id) || operateurNom(db, id) : ''); const n = (g) => L.filter((x) => x.genre === g).length;
  const remettre = (x) => act((d) => journeeRemettre(d, [x.cle]), 'La ligne est de nouveau à faire.');
  return (
    <Sheet title="Écartés et vus" sub="Rien n’est supprimé : remettez une ligne pour qu’elle soit de nouveau à faire." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
      <div data-journee-ecarts={L.length}>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Lignes affichées">{[['', `Tout (${L.length})`], ['vu', `Vus (${n('vu')})`], ['ecarte', `Écartés (${n('ecarte')})`]].map(([k, t]) => <Btn key={k} size="sm" kind={genre === k ? 'primary' : undefined} aria-pressed={genre === k} onClick={() => setGenre(k)} data-journee-ecarts-filtre={k || 'tout'}>{t}</Btn>)}</div>
        <div className="space-y-2">{vues.slice(0, 200).map((x) => (
          <div key={`${x.source}:${x.cle}`} className="card flex flex-wrap items-center gap-2 p-3" data-journee-ecarte={x.cle} data-journee-ecarte-genre={x.genre}>
            <span className="min-w-0 flex-1" style={{ flexBasis: 200 }}>
              <span className="mb-1 flex flex-wrap gap-1"><Chip tone={x.genre === 'vu' ? 'info' : ''}>{x.genre === 'vu' ? '👁 vu' : 'écarté'}</Chip><Chip>{JOURNEE_SORTES_LIBELLES[x.sorte] || x.sorte}</Chip></span>
              <span className="block break-words font-semibold" translate={x.sorte === 'tache' || x.sorte === 'prevision' || x.sorte === 'groupe' ? undefined : 'no'}>{x.objet || x.cle}</span>
              <span className="block text-xs text-ink2"><span className="num">{fmtDate(x.le)}</span>{qui(x.par) ? <span translate="no">{` · ${qui(x.par)}`}</span> : null}{x.jusqua ? <>{' · '}<span>{`de retour le ${fmtDate(x.jusqua)}`}</span></> : x.genre === 'vu' ? <>{' · '}<span>jusqu’à ce que la ligne change</span></> : null}</span>
              {x.motif ? <span className="block text-sm"><span className="text-ink2">Raison : </span><span translate="no">{x.motif}</span></span> : null}
            </span>
            {droit(x.cle) ? <Btn size="sm" onClick={() => remettre(x)} data-journee-remettre={x.cle}>↺ Remettre</Btn> : null}
          </div>))}</div>
        {!L.length ? <p className="text-sm text-ink2" data-journee-ecarts-vide="">Aucune ligne vue ni écartée ces 60 derniers jours.</p> : null}
        <p className="help mt-3">Tâches clôturées et opérations annulées : celles des 60 derniers jours ; les plus anciennes restent dans Hygiène › « Tâches clôturées » et « À réaliser & fiches ».</p>
      </div>
    </Sheet>
  );
}

/* ---------- impression : une case à cocher par ligne ; mise en page retenue sur l'appareil (0.196.0-alpha.1) ---------- */
function journeePrefLire() { try { return journeePrefNorm(JSON.parse(localStorage.getItem(JOURNEE_PREF_CLE) || '{}')); } catch (e) { return journeePrefNorm({}); } }
function journeePrefEcrire(patch) { try { localStorage.setItem(JOURNEE_PREF_CLE, JSON.stringify(journeePrefNorm({ ...journeePrefLire(), ...patch }))); } catch (e) { /* appareil sans stockage : le choix vaut pour cette fois */ } }
function JourneeImprimerSheet({ sections, jour, lieu, onClose }) {
  const { db, R } = useApp(); const ref = useRef(null); const [p, setP] = useState(() => journeePrefLire()); const regler = (x) => { setP((y) => ({ ...y, ...x })); journeePrefEcrire(x); };
  const out = useReportOutput(ref, `ma-journee-${jour}`, { orientation: p.orientation, numeros: true }); const S0 = sections.filter((s) => s.lignes.length); const S1 = S0.filter((s) => !p.sans.includes(s.id));
  const S = useMemo(() => (p.grouper === 'lieu' ? journeeParLieu(db, R, S1) : S1), [db, R, sections, p.grouper, p.sans.join(',')]);
  return (
    <Sheet wide title="Imprimer la journée" sub={p.orientation === 'paysage' ? 'A4 paysage' : 'A4 portrait'} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
      <details className="card mb-3 p-3" data-journee-mise-en-page=""><summary className="cursor-pointer font-semibold">Mise en page</summary>
        <div className="mt-2 flex flex-wrap gap-3">{Object.keys(JOURNEE_IMP_CHOIX).map((k) => <span key={k} className="flex flex-wrap gap-1" role="group" aria-label={{ orientation: 'Sens de la feuille', grouper: 'Rangement des lignes', taille: 'Taille du texte' }[k]}>{JOURNEE_IMP_CHOIX[k].map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', p[k] === v && 'on')} aria-pressed={p[k] === v} onClick={() => regler({ [k]: v })} data-journee-imp={`${k}:${v}`}>{l}</button>)}</span>)}</div>
        <div className="mt-2" data-journee-imp-pages=""><Check checked={p.pages} onChange={(v) => regler({ pages: v })} label={p.grouper === 'lieu' ? 'Une page par lieu' : 'Une page par rubrique'} /></div>
        {S0.length > 1 ? <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Rubriques imprimées">{S0.map((s) => { const on = !p.sans.includes(s.id); return <button key={s.id} type="button" className={cx('opr-tog', on && 'on')} aria-pressed={on} onClick={() => regler({ sans: on ? [...p.sans, s.id] : p.sans.filter((x) => x !== s.id) })} data-journee-imp-rubrique={s.id}>{s.label}</button>; })}</div> : null}
      </details>
      <div className="fiche-scroll"><div ref={ref} className="report" style={p.taille === 'g' ? { fontSize: '1.2em' } : undefined} data-journee-impression={S.reduce((n, s) => n + s.lignes.length, 0)} data-journee-impression-forme={`${p.orientation}:${p.grouper}`}><ReportHead title="Ma journée" sub={fmtDate(jour)} />
        {lieu ? <p className="muted"><span>Lieu : </span><span translate="no">{lieu}</span></p> : null}
        {S.map((s, si) => <div key={s.id} data-journee-impression-section={s.id}>{p.pages && si ? <div className="pdf-break reg-saut" /> : null}<h3><span translate={s.donnee ? 'no' : undefined}>{s.label}</span> <span>{`(${s.lignes.length})`}</span></h3>
          <table style={p.taille === 'g' ? { fontSize: '1.15em' } : undefined}><thead><tr><th style={{ width: 28 }} aria-label="Fait"></th><th>À faire</th><th style={{ width: '32%' }}>Précisions</th><th style={{ width: '18%' }}>Fait par, heure</th></tr></thead>
            <tbody>{s.lignes.map((l) => { const t = journeeTextes(db, R, l); return <tr key={l.cle} style={{ breakInside: 'avoid' }} data-journee-impression-ligne={l.cle}><td><span aria-hidden="true" style={{ display: 'inline-block', width: 13, height: 13, border: '1.5px solid #333', borderRadius: 2 }} /></td>
              <td><b translate={t.donnee ? 'no' : undefined}>{t.titre}</b></td><td><JourneeDetail L={t.detail} />{l.tone === 'bad' || l.tone === 'warn' ? <div><b>{JOURNEE_TON_TEXTE[l.tone]}</b></div> : null}</td><td></td></tr>; })}</tbody></table></div>)}
        {!S.length ? <p>Rien à faire aujourd’hui.</p> : null}
      </div></div>
    </Sheet>
  );
}
