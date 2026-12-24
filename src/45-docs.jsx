/* ============ DOCUMENTS JOINTS (fichiers dans IndexedDB) · LOGO ET IDENTITÉ DE L'ENTREPRISE ============ */
const DOC_DB = 'oenotrack-docs'; const DOC_STORE = 'fichiers'; const DOC_MAX = 40 * 1024 * 1024;
const DOC_CATS = {
  op: [['enregistrement', 'Fiche d’enregistrement remplie'], ['bon', 'Bon / DAE'], ['analyse', 'Bulletin d’analyse'], ['photo', 'Photo'], ['autre', 'Autre document']],
  arrivage: [['certificat', 'Certificat de conformité'], ['certificat_lot', 'Certificat d’analyse du lot'], ['controle_reception', 'Fiche de contrôle de réception'], ['fiche_technique', 'Fiche technique'], ['fds', 'Fiche de données de sécurité (FDS)'], ['bon', 'Bon de livraison'], ['autre', 'Autre document']],
  produitHygiene: [['fds', 'Fiche de données de sécurité (FDS)'], ['ft', 'Fiche technique'], ['contact', 'Déclaration de conformité (contact alimentaire)'], ['certif', 'Attestation bio, Demeter… (revendications)'], ['autre', 'Autre document']],
  produit: [['fds', 'Fiche de données de sécurité (FDS)'], ['ft', 'Fiche technique'], ['certificat', 'Certificat / attestation (bio, allergènes, OGM…)'], ['alimentarite', 'Déclaration de conformité (contact alimentaire)'], ['autre', 'Autre document']], // intrants (0.20.0-alpha.1)
  produitMaintenance: [['fds', 'Fiche de données de sécurité (FDS)'], ['ft', 'Fiche technique'], ['nsf', 'Certificat d’enregistrement NSF'], ['certificat', 'Déclaration de conformité (contact alimentaire)'], ['autre', 'Autre document']], // produits de maintenance (0.36.0-alpha.1)
  chantier: [['ordre', 'Ordre de fabrication'], ['nettoyage', 'Attestation de nettoyage et de désinfection'], ['chantier', 'Fiche de chantier signée'], ['bon', 'Bon d’intervention'], ['controle', 'Fiche de contrôle'], ['photo', 'Photo'], ['autre', 'Autre document']], // chantiers de tirage (0.42.0-alpha.2)
  planCuverie: [['plan', 'Plan de la cuverie'], ['autre', 'Autre document']], planLieux: [['plan', 'Plan du bâtiment'], ['autre', 'Autre document']], // 0.162.0-alpha.1 : fond d’un plan des lieux
  planImpression: [['modele', 'Modèle de présentation du plan'], ['autre', 'Autre document']], // 0.69.0-alpha.1 : document de référence de l’impression du plan de nettoyage
  chantierMise: [['ordre', 'Ordre de fabrication'], ['nettoyage', 'Attestation de nettoyage et de désinfection'], ['chantier', 'Fiche de chantier signée'], ['bon', 'Bon d’intervention'], ['controle', 'Fiche de contrôle'], ['photo', 'Photo'], ['autre', 'Autre document']], // chantiers de tirage (0.42.0-alpha.2) // 0.50.0-alpha.2 : chantiers de mise en bouteille
  equipement: MATERIEL_DOC_CATS, // équipements (0.28.0-alpha.1) ; 0.72.0-alpha.1 : fiche technique, alimentarité, conformité, rapport de contrôle (31b)
  contenant: MATERIEL_DOC_CATS, // 0.72.0-alpha.1 : cuves, fûts, foudres…
  receptionHygiene: [['bon', 'Bon de livraison'], ['facture', 'Facture'], ['photo', 'Photo'], ['autre', 'Autre document']], // 0.182.0-alpha.1
  fournisseurDoc: [['certificat', 'Certificat ou attestation'], ['autre', 'Autre document']], // 0.147.0-alpha.1 : documents des fournisseurs
  titre: [['gamma2', 'Document rendu par Gamma 2'], ['cmr', 'Lettre de voiture (CMR)'], ['bon', 'Bon de livraison ou facture'], ['photo', 'Photo'], ['autre', 'Autre document']], // 0.186.0-alpha.1 : pièces jointes d'un titre de mouvement
};
const docCatLabel = (kind, id) => ((DOC_CATS[kind] || DOC_CATS.op).find((c) => c[0] === id) || [id, id === 'autre' ? 'Autre document' : id])[1];
const fmtSize = (n) => (n >= 1073741824 ? `${fmt(n / 1073741824, 1)} Go` : n >= 1048576 ? `${fmt(n / 1048576, 1)} Mo` : `${fmt(Math.max(1, n / 1024))} Ko`); // 0.87.0-alpha.1 : Go (espace du navigateur)
const docIcon = (mime) => (/pdf/.test(mime) ? '📄' : /^image\//.test(mime) ? '🖼' : /sheet|excel|csv/.test(mime) ? '📊' : /word|document|text/.test(mime) ? '📝' : '📎');

let _idb = null;
// 0.100.0-alpha.1 : connexion refermée par le navigateur (onclose) ou réclamée par un autre onglet (onversionchange) → rouverte à la demande
// suivante ; avant, elle restait en mémoire et toute écriture échouait jusqu'au rechargement, avec le message « stockage plein »
function idb() {
  if (_idb) return _idb;
  const p = new Promise((res, rej) => {
    try {
      const r = window.indexedDB.open(DOC_DB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(DOC_STORE)) r.result.createObjectStore(DOC_STORE); };
      r.onsuccess = () => { const d = r.result; d.onclose = () => { if (_idb === p) _idb = null; }; d.onversionchange = () => { try { d.close(); } catch (e) { /* déjà fermée */ } if (_idb === p) _idb = null; }; res(d); };
      r.onerror = () => rej(r.error || new Error('IndexedDB indisponible')); r.onblocked = () => rej(new Error('IndexedDB indisponible (ouverture bloquée)'));
    } catch (e) { rej(e); }
  });
  _idb = p; p.catch(() => { if (_idb === p) _idb = null; });
  return p;
}
const idbUne = (mode, fn) => idb().then((d) => new Promise((res, rej) => {
  let tx; try { tx = d.transaction(DOC_STORE, mode); } catch (e) { rej(e); return; }
  let rq; try { rq = fn(tx.objectStore(DOC_STORE)); } catch (e) { rej(e); return; }
  tx.oncomplete = () => res(rq ? rq.result : undefined); tx.onerror = () => rej(tx.error || (rq && rq.error) || new Error('Écriture interrompue'));
  tx.onabort = () => rej(tx.error || (rq && rq.error) || Object.assign(new Error('Écriture interrompue'), { name: 'AbortError' }));
}));
// une seconde tentative sur une connexion neuve quand la première a été rompue (jamais pour un manque de place ni un fichier illisible)
const idbRun = async (mode, fn) => { try { return await idbUne(mode, fn); } catch (e) { if (docErreurCause(e) !== 'connexion') throw e; _idb = null; return idbUne(mode, fn); } };
/* 0.100.0-alpha.1 — documents « à la demande » : branchements posés par la synchronisation (68g useCloud) quand un dossier est relié.
   lire(id) → Blob d'un document dont la copie locale est libérée ; liberer({ octets, quoi, ids, auto }) → nombre de copies libérées ;
   rapatrier(ids?) → nombre de documents remis sur l'appareil ; lie, nom (service), liberes { id: date } pour l'affichage. */
const DOC_DISTANT = { lire: null, liberer: null, rapatrier: null, lie: false, nom: '', liberes: {} };
const DOCS_DEMANDE_EVT = 'oenotrack-docs-demande';
const docsDemandeSignaler = () => { try { window.dispatchEvent(new Event(DOCS_DEMANDE_EVT)); } catch (e) { /* ignoré */ } };
const docsAppareilLire = () => { try { return docsAppareilNorm(JSON.parse(localStorage.getItem(DOCS_APPAREIL_CLE) || '{}')); } catch (e) { return docsAppareilNorm({}); } };
const docsAppareilEcrire = (o) => { try { localStorage.setItem(DOCS_APPAREIL_CLE, JSON.stringify(docsAppareilNorm(o))); } catch (e) { /* stockage indisponible */ } docsDemandeSignaler(); };
// état montré par les listes de documents : dossier relié, copies libérées, épingles (suivi par un événement, sans rendu de toute l'application)
function useDocsDemande() {
  const [, maj] = useState(0);
  useEffect(() => { const f = () => maj((n) => n + 1); window.addEventListener(DOCS_DEMANDE_EVT, f); return () => window.removeEventListener(DOCS_DEMANDE_EVT, f); }, []);
  const A = docsAppareilLire(); return { lie: !!DOC_DISTANT.lie, nom: DOC_DISTANT.nom || '', liberes: DOC_DISTANT.liberes || {}, gardes: A.gardes, ouverts: A.ouverts };
}
// erreur d'un document notée dans l'enregistreur de stabilité de l'appareil (cause et détail technique, jamais le nom du fichier)
function docErreurNoter(e, quoi) { try { stabEcrire(stabErreur(stabLire(), `Document (${quoi || 'écriture'}) : ${docErreurCause(e)} — ${docErreurDetail(e)}`)); } catch (x) { /* ignoré */ } }
// message exact d'un enregistrement refusé (place utilisée et accordée lues dans le navigateur quand c'est la place qui manque)
async function docErreurTexte(e, nom) {
  const cause = docErreurCause(e); let usage; let quota;
  if (cause === 'quota') { try { const x = await navigator.storage.estimate(); usage = x.usage; quota = x.quota; } catch (er) { /* inconnu */ } }
  return docErreurMessage(cause, { nom, usage, quota, detail: docErreurDetail(e) });
}
// 0.38.0-alpha.1 : documents chiffrés par le coffre de l'appareil (33d-coffre.js) ; ceux rangés avant restent lus tels quels
const docPutBrut = async (id, blob) => { const b = await coffreBlobChiffrer(blob); return idbRun('readwrite', (s) => s.put(b, id)); };
// 0.100.0-alpha.1 : la place manque → copies locales de documents déjà envoyés dans le dossier relié libérées, puis nouvelle tentative
const docPut = async (id, blob) => {
  try { return await docPutBrut(id, blob); } catch (e) {
    docErreurNoter(e, 'écriture');
    if (docErreurCause(e) === 'quota' && DOC_DISTANT.liberer) { let n = 0; try { n = await DOC_DISTANT.liberer({ octets: ((blob && blob.size) || 0) * 2 + DOCS_LIBERER_MARGE, auto: true }); } catch (e2) { n = 0; } if (n) return docPutBrut(id, blob); }
    throw e;
  }
};
const docGetLocal = async (id) => coffreBlobDechiffrer(await idbRun('readonly', (s) => s.get(id)));
// copie locale libérée → document relu dans le dossier relié (erreur { enLigne: true, message } sans connexion)
const docGet = async (id) => { const b = await docGetLocal(id); if (b || !DOC_DISTANT.lire || !(DOC_DISTANT.liberes || {})[id]) return b; return DOC_DISTANT.lire(id); };
// 0.84.0-alpha.1 (audit de stabilité) : présence d'un document vérifiée par sa clé — avant, chaque synchronisation lisait et déchiffrait
// tous les documents joints (centaines de Mo à chaque réception avec des dizaines de FT / FDS)
const docExiste = async (id) => ((await idbRun('readonly', (s) => s.count(id))) || 0) > 0;
const docDel = (id) => idbRun('readwrite', (s) => s.delete(id));
// 0.137.0-alpha.1 : documents joints fictifs du jeu d'exemple (35b, EXEMPLE_DOCS) — les PDF sont écrits sur l'appareil quand le jeu
// d'exemple est ouvert ou rechargé ; un document déjà présent n'est jamais réécrit
async function exempleDocsPoser(db) {
  const L = typeof EXEMPLE_DOCS !== 'undefined' ? EXEMPLE_DOCS.filter((x) => (db.docs || []).some((d) => d && d.id === x.id)) : []; let n = 0;
  for (const x of L) { try { if (!(await docExiste(x.id))) { await docPut(x.id, new Blob([exempleDocOctets(x.id)], { type: 'application/pdf' })); n += 1; } } catch (e) { /* sans rangement des documents : rien à faire */ } }
  return n;
}
function ExempleDocs() {
  const { db } = useApp(); const exemple = !!(db && db.meta && db.meta.exemple); const nb = ((db && db.docs) || []).length;
  useEffect(() => { if (exemple) exempleDocsPoser(db); }, [exemple, nb]);
  return null;
}
const docKeys = () => idbRun('readonly', (s) => s.getAllKeys());
const newDocId = () => `doc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const blobToBytes = async (b) => new Uint8Array(await b.arrayBuffer());

// Ajout de fichiers : contenu → IndexedDB, puis métadonnées → base (sauvegardées avec le reste)
function useDocActions() {
  const { act, toast, confirm } = useApp();
  const add = async (files, cible, cat, extra, noms) => { // extra (0.34.0-alpha.1) : { partId } — partenaire d'une entrée de moûts ; noms (0.183.0-alpha.1) : nom choisi de chaque fichier
    let n = 0; const F = Array.from(files || []);
    for (const file of F) {
      if (file.size > DOC_MAX) { toast(`« ${file.name} » dépasse ${fmtSize(DOC_MAX)} : non joint.`, 'bad'); continue; }
      const id = newDocId();
      try { await docPut(id, file); } catch (e) { toast(await docErreurTexte(e, file.name), 'bad'); return n; } // 0.100.0-alpha.1 : cause exacte
      const r = act((d) => docMetaAdd(d, { id, nom: gardeNomPropre(file.name), titre: noms ? noms[F.indexOf(file)] : '', mime: file.type, taille: file.size, cat: typeof cat === 'function' ? cat(file) : cat, cible, garde: gardeResume(GARDE_VERDICTS.get(file)), ...(extra || {}) }));
      if (r.ok) n += 1;
    }
    if (n) toast(n > 1 ? `${n} documents joints.` : 'Document joint.');
    return n;
  };
  const download = async (doc) => {
    try { const b = await docGet(doc.id); if (!b) { toast('Fichier introuvable dans ce navigateur (sauvegarde des documents à restaurer ?).', 'bad'); return; } const r = await saveFile(docNomFichier(doc), await blobToBytes(b), doc.mime || 'application/octet-stream'); /* 0.149.0-alpha.1 : nom choisi */ if (!r.ok && !r.declined) toast(failMsg(r), 'bad'); } catch (e) { toast(e && e.enLigne ? e.message : 'Lecture du document impossible.', 'bad'); }
  };
  const remove = async (doc) => {
    if (!(await confirm({ title: 'Retirer ce document ?', body: `« ${docNom(doc)} » sera supprimé de ce navigateur.`, ok: 'Retirer', danger: true }))) return;
    try { await docDel(doc.id); } catch (e) { /* fichier déjà absent */ }
    docsTexteOublier([doc.id]).catch(() => null); // 0.183.0-alpha.1
    act((d) => docMetaDel(d, doc.id), 'Document retiré.');
  };
  return { add, download, remove };
}

/* ---------- 0.149.0-alpha.1 : nom d'un document (choisi dans l'application ; fichier d'origine gardé) ---------- */
// nom affiché, puis le nom du fichier d'origine en petit quand il diffère
function DocNomAffiche({ d, origine = true }) {
  return <><span translate="no" data-doc-nom={d.id}>{docNom(d)}</span>{origine && docRenomme(d) ? <span className="text-xs text-ink2" data-doc-fichier-origine={d.id}>{' · '}<span>fichier :</span>{' '}<span translate="no">{d.nom}</span></span> : null}</>;
}
function DocRenommerSheet({ doc, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const d = (db.docs || []).find((x) => x && x.id === doc.id) || doc; const [t, setT] = useState(docNom(d));
  const ok = () => { const r = act((x) => docTitreSet(x, d.id, t, uid), 'Document renommé.'); if (r && r.ok) onClose(); return r; };
  return (<FormSheet title="Renommer le document" sub={d.nom} onClose={onClose} onSave={ok} saveLabel="✓ Renommer">
    <div className="grid gap-2" data-doc-renommer-sheet={d.id}>
      <Field label="Nom du document" champ="titre" help="Le nom affiché partout dans l’application et donné au fichier téléchargé ; le fichier d’origine n’est pas modifié."><input className="inp" value={t} maxLength={DOC_TITRE_MAX} onChange={(e) => setT(e.target.value)} aria-label="Nom du document" data-doc-titre="" autoFocus /></Field>
      <p className="text-sm text-ink2"><span>Fichier d’origine :</span>{' '}<span translate="no">{d.nom}</span>{' '}<button type="button" className="linkish" onClick={() => setT(d.nom)} data-doc-titre-origine="">Reprendre ce nom</button></p>
    </div>
  </FormSheet>);
}
// bouton « ✎ Renommer » de la visionneuse
function DocRenommerBtnTexte({ d, locked }) { const [ouvert, setOuvert] = useState(false); if (locked) return null; return <><Btn onClick={() => setOuvert(true)} data-doc-renommer-visionneuse={d.id}>✎ Renommer</Btn>{ouvert ? <DocRenommerSheet doc={d} onClose={() => setOuvert(false)} /> : null}</>; }
// bouton « ✎ » d'une ligne de document (jamais en lecture seule)
function DocRenommerBtn({ d, locked }) {
  const [ouvert, setOuvert] = useState(false); if (locked) return null;
  // les clics de la fenêtre ne remontent pas à la ligne du tableau (qui s'ouvrirait)
  return <span className="contents" onClick={(e) => e.stopPropagation()}><Btn size="sm" kind="ghost" onClick={() => setOuvert(true)} aria-label={`Renommer ${docNom(d)}`} title="Renommer" data-doc-renommer={d.id}>✎</Btn>{ouvert ? <DocRenommerSheet doc={d} onClose={() => setOuvert(false)} /> : null}</span>;
}

// verdict de la garde des importations sur un document joint
const GardeChip = ({ d }) => (d && d.garde && d.garde.statut === 'suspect' ? <Chip tone="bad" title={(d.garde.notes || []).join(' ; ')}>⚠ signalé</Chip> : d && d.garde && d.garde.statut === 'nettoye' ? <Chip tone="warn" title={(d.garde.notes || []).join(' ; ')}>🛡 désarmé</Chip> : null);
// Visionneuse (0.27.0-alpha.1) : l'aperçu suit le type RÉEL du fichier (lu dans son contenu), jamais le type annoncé — image (hors SVG)
// affichée comme image, PDF dans le lecteur PDF du navigateur, texte affiché comme texte (jamais interprété comme une page web) ;
// document signalé par la garde : pas d'aperçu, téléchargement après confirmation.
function DocViewer({ doc: doc0, onClose, locked }) {
  const { db: dbV } = useApp(); const doc = ((dbV && dbV.docs) || []).find((x) => x && x.id === doc0.id) || doc0; // 0.149.0-alpha.1 : nom à jour après un renommage
  const [vue, setVue] = useState(null); const [err, setErr] = useState(null); const { download } = useDocActions(); const { confirm } = useApp();
  const suspect = !!(doc.garde && doc.garde.statut === 'suspect');
  useEffect(() => {
    let u = null; let vivant = true;
    (async () => {
      let b = null; try { b = await docGet(doc.id); } catch (e) { if (vivant) setErr(e && e.enLigne ? e.message : 'Lecture impossible (stockage indisponible).'); return; }
      try { docsAppareilEcrire(docsAppareilOuvert(docsAppareilLire(), doc.id)); } catch (e) { /* ignoré */ } // 0.100.0-alpha.1 : dernière ouverture (ordre de libération)
      if (!b) { if (vivant) setErr('Fichier introuvable dans ce navigateur.'); return; }
      if (suspect) { if (vivant) setVue({ kind: 'bloque' }); return; }
      const tete = new Uint8Array(await b.slice(0, 65536).arrayBuffer()); const sig = gardeSignature(tete);
      if (!vivant) return; // 0.38.0-alpha.3 : visionneuse fermée pendant la lecture → aucune URL d'objet créée (elle n'était jamais libérée)
      if (sig.famille === 'image' && sig.type) { u = URL.createObjectURL(new Blob([b], { type: sig.type })); if (vivant) setVue({ kind: 'image', url: u }); return; }
      if (sig.famille === 'pdf') { u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); if (vivant) setVue({ kind: 'pdf', url: u }); return; }
      if (['texte', 'json', 'xml'].includes(sig.famille)) { const t = gardeDecoder(new Uint8Array(await b.slice(0, 2 * GARDE_MO).arrayBuffer()), sig.utf16); if (vivant) setVue({ kind: 'texte', texte: t, coupe: b.size > 2 * GARDE_MO }); return; }
      if (vivant) setVue({ kind: 'aucun' });
    })();
    return () => { vivant = false; if (u) URL.revokeObjectURL(u); };
  }, [doc.id]);
  const telecharger = async () => { if (suspect && !(await confirm({ title: 'Télécharger ce document signalé ?', danger: true, ok: 'Télécharger quand même', body: `« ${docNom(doc)} » a été signalé par la protection des importations (${(doc.garde.notes || []).join(' ; ') || 'contenu dangereux'}). Ne l’ouvrez que si vous connaissez son origine.` }))) return; download(doc); };
  return (
    <Sheet wide title={docNom(doc)} sub={`${fmtSize(doc.taille)} · ajouté le ${fmtDate(doc.date)}`} onClose={onClose} footer={<><DocRenommerBtnTexte d={doc} locked={locked} /><Btn onClick={telecharger}>⬇ Télécharger</Btn><Btn kind="primary" onClick={onClose}>Fermer</Btn></>}>
      {docRenomme(doc) ? <p className="text-xs text-ink2 mb-2" data-doc-fichier-origine={doc.id}><span>fichier :</span>{' '}<span translate="no">{doc.nom}</span></p> : null}
      {err ? <div data-doc-erreur=""><Notice tone="bad">{err}</Notice></div> : !vue ? <div className="text-sm text-ink2">{(DOC_DISTANT.liberes || {})[doc.id] ? 'Téléchargement depuis le dossier relié…' : 'Chargement…'}</div>
        : vue.kind === 'bloque' ? <Notice tone="bad" title="🛡 Document signalé : aperçu désactivé"><div>{(doc.garde.notes || []).join(' ; ') || 'Contenu actif ou type dangereux.'}</div><div>Retirez-le (Paramètres › Sécurité des importations) ou remplacez-le par une version propre.</div></Notice>
          : vue.kind === 'image' ? <img src={vue.url} alt={docNom(doc)} style={{ maxWidth: '100%', maxHeight: '75vh', display: 'block', margin: '0 auto' }} />
            : vue.kind === 'pdf' ? <iframe title={docNom(doc)} src={vue.url} referrerPolicy="no-referrer" style={{ width: '100%', height: '75vh', border: '1px solid var(--line)', borderRadius: 6, background: '#fff' }} />
              : vue.kind === 'texte' ? <><pre className="doc-texte" data-doc-texte="">{vue.texte}</pre>{vue.coupe ? <p className="help">Aperçu limité aux 2 premiers Mo : téléchargez le fichier pour le lire en entier.</p> : null}</>
                : <Empty>Aperçu indisponible pour ce type de fichier : utilisez « Télécharger ».</Empty>}
    </Sheet>
  );
}

const DOC_ACCEPT = 'application/pdf,image/*,.pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.csv,.txt,.json,text/*';
// date de révision / version d'un document (FT, FDS) : affichée, et corrigeable sur les fiches produit
function DocRevision({ d, editable, avertir }) {
  const { act } = useApp(); const [ed, setEd] = useState(false); const [r, setR] = useState(d.revision || ''); const [v, setV] = useState(d.version || '');
  if (ed) return <span className="inline-flex flex-wrap items-center gap-1" data-doc-revision=""><input className="inp" type="date" style={{ width: 150, minHeight: 30, padding: '2px 6px' }} value={r} onChange={(e) => setR(e.target.value)} aria-label="Date de révision du document" /><input className="inp" style={{ width: 80, minHeight: 30, padding: '2px 6px' }} value={v} onChange={(e) => setV(e.target.value)} placeholder="version" aria-label="Version du document" /><Btn size="sm" kind="primary" onClick={() => { const x = act((db) => ficheDocReviser(db, d.id, { revision: r, version: v }), 'Révision du document enregistrée.'); if (x && x.ok) setEd(false); }}>OK</Btn><Btn size="sm" kind="ghost" onClick={() => setEd(false)}>Annuler</Btn></span>;
  const txt = [d.revision ? `rév. ${fmtDate(d.revision)}` : '', d.version ? `v${String(d.version).replace(/^v/i, '')}` : ''].filter(Boolean).join(' · ');
  if (!editable) return txt ? <Chip>{txt}</Chip> : null;
  return <button type="button" className={cx('chip', !txt && avertir && 'chip-warn')} onClick={() => { setR(d.revision || ''); setV(d.version || ''); setEd(true); }} title="Corriger la date de révision ou la version">{txt || (avertir ? 'date de révision ?' : 'dater')} ✎</button>;
}
// 0.100.0-alpha.1 — documents « à la demande » : pastille d'une copie locale libérée, épingle « Garder ici » (dossier relié seulement)
function DocEnLigne({ d }) {
  const DD = useDocsDemande(); if (!DD.liberes[d.id]) return null;
  return <Chip tone="info" title="Copie de cet appareil libérée : le document se télécharge depuis le dossier relié à l’ouverture" data-doc-en-ligne={d.id}>☁ en ligne</Chip>;
}
function DocEpingle({ d }) {
  const DD = useDocsDemande(); const { toast } = useApp(); const [busy, setBusy] = useState(false);
  if (!DD.lie) return null; const fds = docFdsEnVigueur(d); const on = fds || !!DD.gardes[d.id];
  const basculer = async () => {
    if (fds || busy) return; const A = docsAppareilLire(); const nv = !A.gardes[d.id]; docsAppareilEcrire(docsAppareilEpingler(A, d.id, nv));
    if (nv && DD.liberes[d.id] && DOC_DISTANT.rapatrier) { setBusy(true); let x = null; try { x = await DOC_DISTANT.rapatrier([d.id]); } catch (e) { x = { reste: 1, message: (e && e.message) || '' }; } setBusy(false); if (x && x.reste) toast(x.message || 'Téléchargement impossible pour l’instant : le document sera remis sur cet appareil dès que possible.', 'warn'); }
  };
  return <button type="button" className={cx('chip', on && 'chip-accent')} aria-pressed={on} disabled={fds || busy} onClick={basculer} data-doc-epingler={d.id}
    title={fds ? 'FDS en vigueur : toujours gardée sur cet appareil' : on ? 'Gardé sur cet appareil : jamais libéré quand la place manque' : 'Garder ce document sur cet appareil : il ne sera jamais libéré quand la place manque'}>{busy ? 'Téléchargement…' : on ? '✓ gardé ici' : 'Garder ici'}</button>;
}
// filtre / extra (0.34.0-alpha.1) : documents montés (ceux d'un partenaire d'une entrée de moûts) et champs donnés aux fichiers ajoutés
function DocsPanel({ cible, kind = 'op', locked, deposer: deposerPerso, aide, filtre, extra, inputLabel, catDefaut }) {
  const { db, act } = useApp(); const tous = docsOf(db, cible.type, cible.id).filter((d) => !filtre || filtre(d)); const list = tous.filter((d) => !d.archive); const arch = tous.filter((d) => d.archive).sort((a, b) => String(b.revision || b.date).localeCompare(String(a.revision || a.date)));
  const { add, download, remove } = useDocActions();
  const cats = DOC_CATS[kind] || DOC_CATS.op; const [cat, setCat] = useState(catDefaut && cats.some((c) => c[0] === catDefaut) ? catDefaut : cats[0][0]); const [catVue, setCatVue] = useState(false); const [view, setView] = useState(null); const [busy, setBusy] = useState(false);
  const revisable = kind === 'produit' || kind === 'produitHygiene' || kind === 'produitMaintenance';
  const deposer = async (fs) => { if (!fs.length) return; if (deposerPerso) { deposerPerso(fs); return; } N.deposer(fs); };
  const N = useDocsNommer(async (fs, noms) => { setBusy(true); await add(fs, cible, catVue ? cat : (x) => docCatDevine(cats, x.name, cat) /* 0.198.0-alpha.1 (audit E-m5) */, extra, noms); setBusy(false); }); // 0.183.0-alpha.1
  const dep = useDepot(deposer, { disabled: locked || busy }); // tout le bloc accepte le dépôt (liste comprise)
  const ligne = (d, ancien) => (
    <li key={d.id} className={cx('flex flex-wrap items-center gap-2 px-3 py-2 text-sm', ancien && 'opacity-80')}>
      <span aria-hidden="true">{docIcon(d.mime)}</span>
      <button type="button" className="linkish min-w-0 truncate" style={{ maxWidth: '100%' }} onClick={() => setView(d)} title="Ouvrir"><DocNomAffiche d={d} origine={false} /></button>{docRenomme(d) ? <span className="text-xs text-ink2" data-doc-fichier-origine={d.id}><span>fichier :</span>{' '}<span translate="no">{d.nom}</span></span> : null}
      <Chip>{docCatLabel(kind, d.cat)}</Chip><GardeChip d={d} /><DocEnLigne d={d} />{revisable && ['fds', 'ft'].includes(d.cat) ? <DocRevision d={d} editable={!locked && !ancien} avertir={kind === 'produit'} /> : d.revision ? <DocRevision d={d} /> : null}
      <span className="text-xs text-ink2">{fmtSize(d.taille)} · {ancien ? `archivé le ${fmtDate(d.archive)}` : fmtDate(d.date)}</span>
      <span className="ml-auto flex flex-wrap items-center gap-1"><DocEpingle d={d} /><DocLiberer d={d} /><DocRenommerBtn d={d} locked={locked} />{ancien && !locked ? <Btn size="sm" onClick={() => act((x) => ficheDocArchiver(x, d.id, false), 'Version rétablie : elle est de nouveau en vigueur.')} title="Remettre cette version en vigueur">Rétablir</Btn> : null}{!ancien && revisable && !locked && ['fds', 'ft'].includes(d.cat) ? <Btn size="sm" kind="ghost" onClick={() => act((x) => ficheDocArchiver(x, d.id, true), 'Document archivé (versions précédentes).')} title="Ranger dans les versions précédentes">Archiver</Btn> : null}<Btn size="sm" onClick={() => download(d)} aria-label={`Télécharger ${d.nom}`}>⬇</Btn>{!locked ? <Btn size="sm" kind="danger" onClick={() => remove(d)} aria-label={`Retirer ${d.nom}`}>✕</Btn> : null}</span>
    </li>);
  return (
    <div className="space-y-2" {...dep.props} data-docs-panel="">
      {list.length ? <ul className="divide-y divide-[var(--line)] rounded-md border border-line">{list.map((d) => ligne(d, false))}</ul> : <div className="text-sm text-ink2">Aucun document joint.</div>}
      {arch.length ? <details className="rounded-md border border-line" data-docs-archives=""><summary className="cursor-pointer px-3 py-2 text-sm">Versions précédentes archivées <Chip>{arch.length}</Chip></summary><ul className="divide-y divide-[var(--line)] border-t border-line">{arch.map((d) => ligne(d, true))}</ul></details> : null}
      {!locked ? <div className="flex flex-wrap items-center gap-2">
        {deposerPerso ? null : <div style={{ minWidth: 220 }}><SI plain value={cat} onChange={(v) => { setCat(v); setCatVue(true); }} options={cats.map(([v, l]) => ({ value: v, label: l }))} aria-label="Type de document" /></div>}
        <ZoneDepot onFiles={deposer} depot={dep} busy={busy} kind="primary" accept={DOC_ACCEPT} inputLabel={inputLabel} label={deposerPerso ? 'Déposer FT, FDS, certificats…' : 'Joindre des fichiers'} sub={deposerPerso ? 'lus pour reconnaître le type et la date de révision' : undefined} />
        {deposerPerso ? null : N.bloc}
        <span className="help w-full">{aide || <>PDF, photos, documents… conservés dans ce navigateur (sauvegarde complète : Paramètres › 💾 Sauvegarde &amp; Drive).</>}</span>
      </div> : null}
      {view ? <DocViewer doc={view} onClose={() => setView(null)} locked={locked} /> : null}
    </div>
  );
}
// Documents choisis pendant la saisie d'une opération, avant qu'elle existe : le fichier est rangé tout de suite dans ce navigateur,
// sa fiche (métadonnées) est créée avec l'opération validée ou planifiée (docsJoindre) ; formulaire fermé sans enregistrer → fichiers effacés
function DocsAttente({ items: tous, onChange, kind = 'op', filtre, extra, inputLabel, catDefaut }) {
  const items = filtre ? tous.filter(filtre) : tous;
  const { toast } = useApp(); const cats = DOC_CATS[kind] || DOC_CATS.op; const [cat, setCat] = useState(catDefaut && cats.some((c) => c[0] === catDefaut) ? catDefaut : cats[0][0]); const [catVue, setCatVue] = useState(false); const [busy, setBusy] = useState(false);
  const N = useDocsNommer(async (fs, noms) => {
    if (!fs.length) return; setBusy(true); const plus = [];
    for (const file of fs) {
      if (file.size > DOC_MAX) { toast(`« ${file.name} » dépasse ${fmtSize(DOC_MAX)} : non joint.`, 'bad'); continue; }
      const id = newDocId();
      try { await docPut(id, file); } catch (er) { toast(await docErreurTexte(er, file.name), 'bad'); break; }
      plus.push({ id, nom: gardeNomPropre(file.name), ...(noms && docTitreNet(noms[fs.indexOf(file)]) ? { titre: noms[fs.indexOf(file)] } : {}), mime: file.type, taille: file.size, cat: catVue ? cat : docCatDevine(cats, file.name, cat), date: todayISO(), garde: gardeResume(GARDE_VERDICTS.get(file)), ...(extra || {}) });
    }
    setBusy(false); if (plus.length) onChange((L) => [...L, ...plus]);
  }); const deposer = N.deposer; // 0.183.0-alpha.1 : nom choisi avant de joindre
  const dep = useDepot(deposer, { disabled: busy });
  const retirer = (x) => { docDel(x.id).catch(() => { /* déjà absent */ }); onChange((L) => L.filter((y) => y.id !== x.id)); };
  return (
    <div className="space-y-2" data-docs-attente="" {...dep.props}>
      {items.length ? <ul className="divide-y divide-[var(--line)] rounded-md border border-line">{items.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
          <span aria-hidden="true">{docIcon(d.mime)}</span><span className="min-w-0 truncate" style={{ maxWidth: '100%' }} translate="no">{docNom(d)}</span>
          <Chip>{docCatLabel(kind, d.cat)}</Chip><span className="text-xs text-ink2">{fmtSize(d.taille)}</span>
          <span className="ml-auto"><Btn size="sm" kind="danger" onClick={() => retirer(d)} aria-label={`Retirer ${d.nom}`}>✕</Btn></span>
        </li>))}</ul> : null}
      <div className="flex flex-wrap items-center gap-2">
        <div style={{ minWidth: 220 }}><SI plain value={cat} onChange={(v) => { setCat(v); setCatVue(true); }} options={cats.map(([v, l]) => ({ value: v, label: l }))} aria-label="Type de document" /></div>
        <ZoneDepot onFiles={deposer} depot={dep} busy={busy} accept={DOC_ACCEPT} inputLabel={inputLabel} label="Joindre des fichiers" />
        {N.bloc}
      </div>
    </div>
  );
}
// Bouton « 📎 n » qui ouvre la liste des documents d'une opération ou d'un arrivage
function DocsButton({ cible, kind, title }) {
  const { db, openDocs } = useApp(); const n = docsOf(db, cible.type, cible.id).filter((d) => !d.archive).length; // versions archivées non comptées
  return <Btn size="sm" kind={n ? undefined : 'ghost'} onClick={(e) => { e.stopPropagation(); openDocs(cible, kind, title); }} title={n ? `${n} document(s) joint(s)` : 'Joindre des documents'} aria-label={`Documents${title ? ' — ' + title : ''}`}>📎{n ? ` ${n}` : ''}</Btn>;
}
function DocsSheet({ cible, kind, title, onClose }) {
  const { db } = useApp(); const locked = cible.type === 'op' ? (() => { const o = db.ops.find((x) => x.id === cible.id); return !!(o && isLocked(db, o.date)); })() : false;
  const [depot, setDepot] = useState(null); const intrant = cible.type === 'produit'; // FT / FDS d'un intrant : lues, datées, l'ancienne version archivée (0.20.0-alpha.1)
  return <Sheet title="Documents joints" sub={title} onClose={onClose} footer={<Btn kind="primary" onClick={onClose}>Fermer</Btn>}><DocsPanel cible={cible} kind={kind} locked={locked} deposer={intrant ? setDepot : undefined} aide={intrant ? 'Chaque fichier est lu : type (FDS, fiche technique…), date de révision ; une version plus récente remplace la précédente, qui reste dans les versions archivées.' : undefined} />{locked ? <div className="help mt-2">Campagne figée : consultation seule.</div> : null}{depot ? <FichesDepot fichiers={depot} cible={cible} onClose={() => setDepot(null)} /> : null}</Sheet>;
}

/* ---------- logo : redimensionné automatiquement (600 × 240 px maximum) ---------- */
function resizeLogo(file, maxW = 600, maxH = 240) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || maxW, nh = img.naturalHeight || maxH; const k = Math.min(1, maxW / nw, maxH / nh);
        const w = Math.max(1, Math.round(nw * k)), h = Math.max(1, Math.round(nh * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
        let url = c.toDataURL('image/png'); if (url.length > 350000) url = c.toDataURL('image/jpeg', 0.9);
        res({ url, w, h });
      };
      img.onerror = () => rej(new Error('Image illisible : utilisez un PNG, JPG ou SVG.'));
      img.src = rd.result;
    };
    rd.onerror = () => rej(rd.error); rd.readAsDataURL(file);
  });
}
const CompanyLogo = ({ maxH = 48, maxW = 170 }) => { const { db } = useApp(); const e = db.entreprise || {}; return e.logo ? <img src={e.logo} alt={e.nom || 'Logo'} style={{ maxHeight: maxH, maxWidth: maxW, objectFit: 'contain', display: 'block' }} /> : null; };

// 0.59.0-alpha.1 : n° EVV, d’accise et de récoltant (CIVC) — même donnée que la DRM et les déclarations de tirage (16zb-identifiants.js),
// remplie par le questionnaire ; le n° de récoltant n’est proposé qu’avec la Champagne (ou s’il est déjà enregistré)
function IdentifiantsSociete() {
  const { db, act } = useApp(); const lect = useLectureSeule('params'); const v = entrepriseIdentifiants(db); const C = entrepriseIdentsChamps(db);
  const [x, setX] = useState(v); const [err, setErr] = useState({});
  useEffect(() => { setX(entrepriseIdentifiants(db)); }, [v.evv, v.accise, v.recoltant]);
  const enr = (id) => { const val = String(x[id] || '').trim(); if (val === (v[id] || '')) { setErr({ ...err, [id]: '' }); return; }
    const r = act((d) => entrepriseIdentifiantSet(d, id, id === 'accise' ? val.toUpperCase() : val), 'Identifiant enregistré.'); setErr({ ...err, [id]: r && !r.ok ? r.msg : '' }); };
  return (<div className="grid gap-3" data-identifiants-societe="" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
    {C.map((c) => <Field key={c.id} label={c.label} help={err[c.id] ? undefined : c.aide}>
      <input className="inp" value={x[c.id] || ''} disabled={lect} maxLength={c.max} onChange={(ev) => setX({ ...x, [c.id]: ev.target.value })} onBlur={() => enr(c.id)} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); }} aria-label={c.label} aria-invalid={err[c.id] ? 'true' : undefined} data-ident-societe={c.id} translate="no" />
      {err[c.id] ? <div className="champ-erreur" role="alert">{err[c.id]}</div> : null}
      {c.id === 'recoltant' && v.civc && v.codeRecoltant && v.civc !== v.codeRecoltant ? <div className="help text-warn" data-ident-recoltant-ecart="">La DRM (CIVC {v.civc}) et les déclarations de tirage ({v.codeRecoltant}) portent deux numéros différents : en enregistrer un ici les aligne.</div> : null}
    </Field>)}
  </div>);
}
// 0.48.0-alpha.1 : la langue de l'interface va dans Affichage & application, les documents joints dans Sauvegarde & Drive (DocumentsJointsSec, 68d)
function EntrepriseView() {
  const { db, act, toast } = useApp(); const e = db.entreprise || {}; const ref = useRef(null); const suppr = useSupprimer();
  const [nom, setNom] = useState(e.nom || ''); const [adr, setAdr] = useState(e.adresse || ''); const [ids, setIds] = useState(e.identifiants || '');
  useEffect(() => { setNom(e.nom || ''); setAdr(e.adresse || ''); }, [e.nom, e.adresse]);
  const logoDe = async (f) => { if (!f) return; try { const r = await resizeLogo(f); act((d) => entrepriseSet(d, { logo: r.url, logoW: r.w, logoH: r.h }), `Logo enregistré (${r.w} × ${r.h} px).`); } catch (er) { toast(er.message, 'bad'); } };
  const verifier = useGarde(); // logo vérifié (type réel, taille, SVG redessiné en PNG)
  const onLogo = async (ev) => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return; const ok = await verifier([f], 'logo'); if (ok[0]) logoDe(ok[0]); };
  const depLogo = useDepot((fs) => logoDe(fs[0]), { multiple: false, accept: 'image/*,.svg', refus: 'Le logo doit être une image (PNG, JPG ou SVG).', garde: 'logo' });
  return (
    <div className="space-y-6">
      <Sec title="Identité de la société (en-tête des fiches et rapports)">
        <div className="card grid gap-4 p-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
          <div className="space-y-3">
            <Field label="Nom de l’entreprise"><input className="inp" value={nom} onChange={(ev) => setNom(ev.target.value)} onBlur={() => nom !== (e.nom || '') && act((d) => entrepriseSet(d, { nom: nom.trim() }), 'Nom enregistré.')} placeholder="ex. Champagne …" /></Field>
            <Field label="Adresse / mentions"><textarea className="inp" value={adr} onChange={(ev) => setAdr(ev.target.value)} onBlur={() => adr !== (e.adresse || '') && act((d) => entrepriseSet(d, { adresse: adr }), 'Adresse enregistrée.')} /></Field>
            <Field label="Statut (plusieurs choix possibles)" help="Récoltant, coopérative, négociant : le premier coché est repris par les déclarations de tirage."><div className="flex flex-wrap gap-3" data-societe-statuts="">{DECL_STATUTS_DECLARANT.map((x) => { const L = Array.isArray(e.statuts) ? e.statuts : []; return <Check key={x.id} checked={L.includes(x.id)} onChange={(v) => act((d) => { const S = v ? uniq([...L, x.id]) : L.filter((y) => y !== x.id); entrepriseSet(d, { statuts: S }); if (S.length) declarationTirageReglagesSet(d, { statut: DECL_STATUTS_DECLARANT.map((y) => y.id).find((y) => S.includes(y)) }); return okr(); }, 'Statut enregistré.')} label={x.label} />; })}</div></Field>
            <IdentifiantsSociete />
            <Field label="Identifiants officiels imprimés (facultatif)" help="Texte imprimé sur les bons de pesée et de pressoir ; laissé vide, les numéros ci-dessus sont imprimés."><input className="inp" value={ids} onChange={(ev) => setIds(ev.target.value)} onBlur={() => ids !== (e.identifiants || '') && act((d) => entrepriseSet(d, { identifiants: ids.trim().slice(0, 300) }), 'Identifiants enregistrés.')} placeholder="ex. CVI 51… · Accise FR0…" aria-label="Identifiants officiels" /></Field>
          </div>
          <div>
            <span className="lbl">Logo</span>
            <div {...depLogo.props} className={cx('logo-depot flex min-h-[96px] items-center justify-center rounded-md border border-dashed border-line p-3', e.logo || depLogo.sur ? 'bg-white' : 'bg-surface2', depLogo.sur && 'sur')} data-zone-depot="logo">{depLogo.sur ? <span className="text-sm font-semibold" style={{ color: '#333' }}>Lâchez l’image pour en faire le logo</span> : e.logo ? <img src={e.logo} alt="Logo de l’entreprise" style={{ maxHeight: 90, maxWidth: '100%', objectFit: 'contain' }} /> : <span className="text-sm text-ink2">Aucun logo — glissez-déposez une image ici</span>}</div>
            <div className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" onClick={() => ref.current && ref.current.click()}>{e.logo ? 'Changer le logo' : 'Télécharger le logo'}</Btn>{e.logo ? <Btn kind="danger" onClick={() => suppr('Retirer le logo ?', (d) => entrepriseSet(d, { logo: '', logoW: 0, logoH: 0 }), 'Logo retiré.', { ok: 'Retirer', corps: 'Il ne sera plus imprimé sur les rapports et les fiches.' })}>Retirer…</Btn> : null}</div>
            <input ref={ref} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif" hidden onChange={onLogo} aria-label="Fichier du logo" />
            <p className="help">PNG, JPG ou SVG. Le logo est redimensionné automatiquement (600 × 240 px maximum) puis ajusté à la case d’en-tête de chaque fiche et rapport.{e.logoW ? ` Taille actuelle : ${e.logoW} × ${e.logoH} px.` : ''}</p>
          </div>
        </div>
      </Sec>
      <Sec title="Région et types de vins"><div className="card p-4" data-region-societe=""><ProfilResume /></div></Sec>
      <OperateursSection />
    </div>
  );
}
