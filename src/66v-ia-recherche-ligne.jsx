/* ============ RECHERCHE EN LIGNE PAR L'IA : CERTIFICAT NSF, NOTICES DU MATÉRIEL (0.197.0-alpha.1) ============
   Moteur : 17al-ia-recherche-ligne.js. À la demande : des liens à ouvrir, puis le fichier téléchargé à joindre ; rien n'est enregistré seul. */
function IaLienLigne({ url, verifie, label, data }) {
  if (!url) return null;
  return (<div className="flex flex-wrap items-center gap-2 text-sm"><a className="linkish" href={url} target="_blank" rel="noopener noreferrer" data-ia-rl-lien={data}><span>{label}</span>{' ↗'}</a><span className="text-ink2" translate="no">{lienCourt(url)}</span>{verifie ? <Chip tone="ok">source consultée</Chip> : <Chip tone="warn">adresse à vérifier</Chip>}</div>);
}
function IaDeposerFichier({ cible, cat, inputLabel, titre }) {
  const { add } = useDocActions(); const [n, setN] = useState(0); const [busy, setBusy] = useState(false);
  const deposer = async (fs) => { setBusy(true); try { await add(fs, cible, cat, titre ? { titre } : undefined); setN((x) => x + fs.length); } finally { setBusy(false); } };
  return (<div data-ia-rl-depot={cat}><ZoneDepot onFiles={deposer} busy={busy} accept={DOC_ACCEPT} label="Joindre le fichier téléchargé" sub="ouvrez le lien, enregistrez le PDF, puis déposez-le ici" inputLabel={inputLabel} />{n ? <p className="help">{`${n} fichier(s) joint(s).`}</p> : null}</div>);
}
/* ---------- certificat NSF ---------- */
const IA_NSF_TEXTES = { oui: ['ok', 'Trouvé dans l’annuaire d’après cette recherche'], non: ['bad', 'Absent de l’annuaire d’après cette recherche'], incertain: ['warn', 'Résultat incertain : vérifiez vous-même dans l’annuaire'] };
function NsfRechercheBtn({ p }) {
  const { db } = useApp(); const ia = useIaUsage(); const [busy, setBusy] = useState(false); const [res, setRes] = useState(null);
  const chercher = async () => { setBusy(true); try { const P = iaPromptNsfMaj(db, p.id); const R = P && await ia.demander('nsfMaj', P); if (R) setRes(iaLireNsfMaj(db, p.id, R.valeur, R.sources)); } finally { setBusy(false); } };
  return <><IaBouton usage="nsfMaj" busy={busy} onClick={chercher} data-nsf-ia="">Chercher le certificat en cours</IaBouton>{res ? <NsfRechercheSheet p={p} res={res} onClose={() => setRes(null)} /> : null}</>;
}
function NsfRechercheSheet({ p, res, onClose }) {
  const { db, act, uid } = useApp(); const [tone, titre] = IA_NSF_TEXTES[res.inscrit]; const C = res.change; const [ch, setCh] = useState({ numero: false, codes: false, date: false }); const hyg = (db.produitsHygiene || []).some((x) => x.id === p.id);
  const lignes = [['numero', 'N° d’enregistrement', res.numero, nsfNumero(p)], ['codes', 'Catégorie', res.codes.join(', '), nsfCodes(p).join(', ')], ['date', 'Date du certificat', res.date ? fmtDate(res.date) : '', isoOK(p.nsfLe) ? fmtDate(p.nsfLe) : '']].filter((x) => x[2]);
  const reprendre = () => act((d) => nsfReprendre(d, p.id, { ...(ch.numero ? { numero: res.numero } : {}), ...(ch.codes ? { codes: res.codes } : {}), ...(ch.date ? { date: res.date } : {}) }, uid), 'Fiche du produit complétée.');
  return (<Sheet title="Certificat NSF trouvé en ligne" sub={<span translate="no">{p.nom}</span>} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-3" data-nsf-ia-res={res.inscrit}><div className="flex flex-wrap items-center gap-2"><Chip tone={tone}>{titre}</Chip><IaTrace propose /></div>
      {res.produit || res.entreprise ? <p className="text-sm"><span>Dans l’annuaire</span>{' : '}<b translate="no">{[res.produit, res.entreprise].filter(Boolean).join(' · ')}</b></p> : null}
      <IaLienLigne url={res.url} verifie={res.verifie.url} label="Ouvrir la source" data="url" /><IaLienLigne url={res.certificat} verifie={res.verifie.certificat} label="Ouvrir le certificat" data="certificat" />
      {lignes.length ? <div className="space-y-1">{lignes.map(([k, l, v, avant]) => <div key={k} className="flex flex-wrap items-center gap-2 text-sm" data-nsf-ia-champ={k}>{C[k] ? <Check checked={ch[k]} onChange={(x) => setCh({ ...ch, [k]: x })} label={l} /> : <span>{l}</span>}<b translate="no">{v}</b>{C[k] ? <span className="text-ink2" translate="no">{avant || '—'}</span> : <Chip tone="ok">comme sur la fiche</Chip>}</div>)}
        {C.numero || C.codes || C.date ? <Btn size="sm" kind="primary" disabled={!ch.numero && !ch.codes && !ch.date} onClick={reprendre} data-nsf-ia-reprendre="">Reprendre dans la fiche</Btn> : null}</div> : null}
      {res.remarque ? <p className="help" translate="no">{res.remarque}</p> : null}
      {!res.trouve ? <Empty>Rien trouvé : cherchez dans l’annuaire NSF, ou demandez le certificat au fournisseur.</Empty> : null}
      <IaDeposerFichier cible={{ type: hyg ? 'produitHygiene' : 'produitMaintenance', id: p.id }} cat={hyg ? 'certif' : 'nsf'} inputLabel="Certificat NSF téléchargé" titre={`Certificat NSF — ${p.nom}`} />
      <p className="help">La recherche ne vaut pas vérification : ouvrez l’annuaire, puis notez « ✓ Trouvé aujourd’hui » sur la fiche.</p></div></Sheet>);
}
/* ---------- notices d'un matériel ---------- */
function NoticesRechercheBtn({ e }) {
  const { db } = useApp(); const ia = useIaUsage(); const [busy, setBusy] = useState(false); const [res, setRes] = useState(null); const ok = noticeRechercheOk(e);
  const chercher = async () => { setBusy(true); try { const P = iaPromptNotices(db, e.id); const R = P && await ia.demander('noticeMateriel', P); if (R) setRes(iaLireNotices(R.valeur, R.sources)); } finally { setBusy(false); } };
  return (<div className="mt-2 flex flex-wrap items-center gap-2" data-notices-ia={ok ? 'oui' : 'non'}><IaBouton usage="noticeMateriel" busy={busy} disabled={!ok} onClick={chercher} data-notices-ia-chercher="">Chercher les notices en ligne</IaBouton>{ok ? null : <span className="help">Indiquez d’abord la marque ou le modèle sur la fiche.</span>}
    {res ? <NoticesRechercheSheet e={e} res={res} onClose={() => setRes(null)} /> : null}</div>);
}
function NoticesRechercheSheet({ e, res, onClose }) {
  const [cat, setCat] = useState('notice'); const D = res.documents;
  return (<Sheet title="Notices trouvées en ligne" sub={<span translate="no">{[e.marque, e.modele].filter(Boolean).join(' ')}</span>} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-3" data-notices-ia-res={D.length}>
      {D.length ? D.map((x, i) => (<div key={x.url} className="card space-y-1 p-3" data-notice-ia={i}><div className="flex flex-wrap items-center gap-2"><Chip tone="info">{(IA_NOTICE_TYPES.find((y) => y[0] === x.type) || [])[1]}</Chip><b translate="no">{x.titre || lienCourt(x.url)}</b></div>
        <div className="text-sm text-ink2" translate="no">{[x.modele, x.langue, x.date ? fmtDate(x.date) : '', x.source].filter(Boolean).join(' · ')}</div><IaLienLigne url={x.url} verifie={x.verifie} label="Ouvrir le document" data={i} /></div>)) : <Empty>Aucune notice trouvée en ligne : demandez-la au fabricant ou à l’installateur.</Empty>}
      {res.remarque ? <p className="help" translate="no">{res.remarque}</p> : null}<IaTrace propose />
      <Field label="Type du document à joindre"><SI plain value={cat} onChange={setCat} options={MATERIEL_DOC_CATS.filter((x) => IA_NOTICE_TYPES.some((y) => y[0] === x[0])).map(([value, label]) => ({ value, label }))} aria-label="Type du document à joindre" /></Field>
      <IaDeposerFichier cible={{ type: 'equipement', id: e.id }} cat={cat} inputLabel="Notice téléchargée" /></div></Sheet>);
}
