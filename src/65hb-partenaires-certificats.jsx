/* ============ CERTIFICATS DES VENDEURS — ÉCRANS (0.199.0-alpha.1) ============
   Moteur : 16jwb. Bloc des documents de la fiche d'un partenaire, alerte à la réception (jamais un refus), documents à renouveler et
   synthèse de la page Partenaires, alertes du bilan par revendication. */
function PartenaireCertificats({ pid }) {
  const lect = useFdLecture('partenaires');
  return <div data-partenaire-certificats={pid}><FdDocsBloc domaine="partenaires" fid={pid} lect={lect} cle="partenaire" titre="Certificats et attestations" vide="Aucun document : rangez ici le certificat bio du vendeur et ses autres attestations, avec leurs dates." /></div>;
}
// L = [{ pid, qualifId }] de la saisie en cours
function VendeurBioNotice({ L, date }) {
  const { db } = useApp(); const A = vendeurBioAlertes(db, L, isoOK(date) ? date : todayISO()); if (!A.length) return null;
  return <div data-vendeur-bio={A.length}><Notice tone="warn" title="Certificat bio du vendeur">{A.map((e) => <div key={e.partenaire.id}>{e.msg}</div>)}<div className="help">Réception enregistrable : ce n’est qu’un rappel.</div></Notice></div>;
}
// page Partenaires : ce qui est à renouveler, synthèse à imprimer
function PartenairesCertificatsBarre({ onOuvrir }) {
  const { db } = useApp(); const [synth, setSynth] = useState(false); const today = todayISO(); const A = useMemo(() => fdATraiter(db, 'partenaires', today), [db, today]); if (!vbSuivi(db)) return null;
  return (<div className="mb-3" data-partenaires-certificats={A.length}>
    {A.length ? <Notice tone="warn" title={`Certificats des partenaires à renouveler (${A.length})`}><ul className="list-disc pl-5">{A.map(({ x }) => <li key={x.id}><button type="button" className="linkish" onClick={() => onOuvrir(x.fournisseurId)} data-partenaire-a-renouveler={x.fournisseurId}><span translate="no">{fdNomFournisseur(db, 'partenaires', x.fournisseurId)}</span></button>{' · '}<span>{fdTypeNom(x.type)}</span>{' '}<FdEtatChip x={x} date={today} /></li>)}</ul></Notice> : null}
    <Btn className="mt-2" onClick={() => setSynth(true)} data-partenaires-synthese="">🖨 Synthèse des certificats</Btn>
    {synth ? <FdSyntheseSheet domaine="partenaires" onClose={() => setSynth(false)} /> : null}
  </div>);
}
// état du certificat dans la liste des partenaires
function PartenaireCertificatChip({ pid }) { const { db } = useApp(); const r = fdResume(db, 'partenaires', pid); return r.etat && r.etat !== 'valide' && r.etat !== 'sansDate' ? <span data-partenaire-certificat-etat={r.etat}><Chip tone={fdEtatTon(r.etat)}>{`certificat : ${fdEtatNom(r.etat)}`}</Chip></span> : null; }
// bilan par revendication : vendeurs sans certificat valable le jour d'une réception de la campagne
function VbBilanBloc({ c, qualifId }) {
  const { db } = useApp(); const lect = useLectureSeule('trace'); const [ec, setEc] = useState(null); const A = vbBilan(db, c, qualifId); if (!A.length) return null;
  return (<div data-vb-bilan={A.filter((a) => !a.ecarte).length}><Notice tone={A.some((a) => !a.ecarte) ? 'warn' : 'info'} title="Certificats bio des vendeurs"><ul className="list-disc pl-5">{A.map((a) => <li key={a.apporteurId} data-vb-bilan-ligne={a.apporteurId}><span className={a.ecarte ? 'text-ink2' : undefined}>{vbTexte(a)}</span>{' '}{a.ecarte ? <Chip>{`écartée : ${a.ecarte.motif}`}</Chip> : lect ? null : <Btn size="sm" onClick={() => setEc({ lotId: vbBilanId(c.id, qualifId), cle: confCle(a), texte: vbTexte(a) })} data-vb-bilan-ecarter={a.apporteurId}>Écarter…</Btn>}</li>)}</ul></Notice>
    {ec ? <ConformiteEcartSheet {...ec} onClose={() => setEc(null)} /> : null}</div>);
}
