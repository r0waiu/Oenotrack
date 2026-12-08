/* ============ ARCHIVES DU JOURNAL DES ACCÈS — INTERFACE (0.86.0-alpha.1) ============
   Moteur : 34d-audit-archives.js. Paramètres › Utilisateurs & droits › Journal des accès :
   - « 📦 Archiver le journal (n) » (administrateur, entrées de plus de 24 mois) : ArchiverJournalSheet — 1) fichier chiffré enregistré
     (clé de l'équipe si elle est sur l'appareil, sinon mot de passe de l'archive), 2) case « fichier rangé en lieu sûr », 3) retrait ;
   - « Ouvrir une archive… » : ArchiveJournalSheet — déchiffrement, empreinte vérifiée, entrées, export CSV / Excel ;
   - registre des archives (ArchivesJournalListe). */
function useCleEquipeIci(db) {
  const reg = chiffrementReglage(db); const [k, setK] = useState(null);
  useEffect(() => { let vif = true; setK(null); if (reg) chiffrementCleAppareil(reg.cleId).then((x) => { if (vif) setK(x || null); }).catch(() => {}); return () => { vif = false; }; }, [reg && reg.cleId]);
  return k;
}
function ArchiverJournalSheet({ onClose }) {
  const { db, act, uid, toast } = useApp(); const auj = todayISO(); const E = useMemo(() => auditArchivables(db, auj), [db, auj]);
  const kEquipe = useCleEquipeIci(db); const [mode, setMode] = useState(''); const m = mode || (kEquipe ? 'equipe' : 'mdp');
  const [mdp, setMdp] = useState(''); const [conf, setConf] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [fichier, setFichier] = useState(null); const [range, setRange] = useState(false);
  const du = E.length ? fmtDate(String(E[0].date).slice(0, 10)) : ''; const au = E.length ? fmtDate(String(E[E.length - 1].date).slice(0, 10)) : '';
  const enregistrer = async () => {
    setErr(''); if (!E.length) return;
    if (m === 'mdp') { const e = chiffrementMdpErreur(mdp, conf); if (e) { setErr(e); return; } }
    setBusy(true);
    try {
      const k = m === 'equipe' ? kEquipe : await chiffrementDeriver(mdp);
      const F = await auditArchiveFichier(db, E, k, { chiffre: m, par: uid || '' });
      const r = await saveFile(F.nom, F.texte, 'application/json');
      if (!r.ok) { if (r.declined) toast('Export annulé.'); else toast(failMsg(r), 'bad'); return; }
      setFichier(F); toast(`Archive enregistrée : ${F.nom}`);
    } catch (e) { setErr((e && e.message) || 'Impossible de créer l’archive.'); } finally { setBusy(false); }
  };
  const retirer = () => { if (!fichier || !range) return; const r = act((d) => auditArchiver(d, fichier, uid, auj), `Journal archivé : ${fichier.n} entrée(s) retirée(s) de la base.`); if (r && r.ok) onClose(); return r; };
  return (
    <FormSheet title="Archiver le journal des accès" sub={`Entrées de plus de ${AUDIT_GARDER_MOIS} mois : ${E.length}${E.length ? ` (du ${du} au ${au})` : ''}`} onClose={onClose}
      onSave={fichier ? retirer : enregistrer} saveLabel={busy ? 'Chiffrement…' : fichier ? `Retirer ${fichier.n} entrée(s) de la base` : '⬇ Enregistrer l’archive chiffrée'} disabled={busy || !E.length || (fichier && !range)}>
      <div data-journal-archiver>
        <Aide id="journal-archiver" resume="Garder le journal léger sans rien perdre">Les entrées de plus de {AUDIT_GARDER_MOIS} mois sont d’abord enregistrées dans un fichier chiffré que vous gardez (avec vos sauvegardes). Elles ne sont retirées de la base qu’ensuite ; l’archivage est noté au journal et au registre des archives. Le fichier se relit avec « Ouvrir une archive… ».</Aide>
        {!E.length ? <Notice tone="info">Aucune entrée de plus de {AUDIT_GARDER_MOIS} mois : rien à archiver.</Notice> : null}
        {E.length && !fichier ? (
          <div className="space-y-3 mt-3">
            {kEquipe ? (
              <div className="flex flex-col gap-1" role="radiogroup" aria-label="Chiffrement de l’archive">
                <label className="check-l inline-flex items-center gap-2 text-sm"><input type="radio" name="arch-ch" checked={m === 'equipe'} onChange={() => setMode('equipe')} data-archive-chiffre="equipe" />Clé de l’équipe (mot de passe de chiffrement des sauvegardes)</label>
                <label className="check-l inline-flex items-center gap-2 text-sm"><input type="radio" name="arch-ch" checked={m === 'mdp'} onChange={() => setMode('mdp')} data-archive-chiffre="mdp" />Mot de passe propre à cette archive</label>
              </div>
            ) : <Notice tone="info">Chiffrement de l’équipe absent de cet appareil : choisissez un mot de passe pour l’archive.</Notice>}
            {m === 'mdp' ? (
              <div className="grid gap-3 sm:grid-cols-2" data-archive-mdp>
                <Field label="Mot de passe de l’archive" help={`Au moins ${CHIFFRE_MDP_MIN} caractères. Sans lui, l’archive est illisible : notez-le en lieu sûr.`}><MdpInput value={mdp} onChange={setMdp} label="Mot de passe de l’archive" autoComplete="new-password" /></Field>
                <Field label="Confirmer le mot de passe"><MdpInput value={conf} onChange={setConf} label="Confirmer le mot de passe" autoComplete="new-password" /></Field>
              </div>
            ) : null}
          </div>
        ) : null}
        {fichier ? (
          <div className="space-y-3 mt-3" data-archive-enregistree>
            <Notice tone="ok" title="Archive enregistrée">« {fichier.nom} » — {fichier.n} entrée(s), empreinte {fichier.empreinte.slice(0, 16)}…</Notice>
            <Check checked={range} onChange={setRange} label="Le fichier est rangé en lieu sûr (avec les sauvegardes)" />
          </div>
        ) : null}
        {err ? <div className="login-err mt-2" role="alert">{err}</div> : null}
      </div>
    </FormSheet>
  );
}
function ArchiveJournalSheet({ onClose }) {
  const { db, toast } = useApp(); const fileRef = useRef(null); const [texte, setTexte] = useState(''); const [nom, setNom] = useState(''); const [mdp, setMdp] = useState('');
  const [res, setRes] = useState(null); const [busy, setBusy] = useState(false); const [q, setQ] = useState('');
  const lire = async (t, m) => { setBusy(true); try { setRes(await auditArchiveLire(t, m, db)); } finally { setBusy(false); } };
  const onFile = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; let t = ''; try { t = await lectureFichier(f); } catch (er) { toast('Lecture du fichier impossible.', 'bad'); return; } setTexte(t); setNom(f.name); setMdp(''); await lire(t, ''); };
  const c = res && res.ok ? res.contenu : null; const us = (c && c.utilisateurs) || {};
  const qui = (a) => (a.uid ? (us[a.uid] && (us[a.uid].nom || us[a.uid].identifiant)) || utilisateurNom(db, a.uid) : '—');
  const L = c ? c.entrees.filter((a) => !q || norm(`${a.resume} ${qui(a)} ${a.appareil || ''}`).includes(norm(q))) : [];
  const reg = () => ({ id: `journal-acces-archive-${c.du}-${c.au}`, title: 'Journal des accès (archive)', headers: ['Date', 'Heure', 'Utilisateur', 'Identifiant', 'Action', 'Détail', 'Appareil'], rows: L.map((a) => [String(a.date || '').slice(0, 10), String(a.date || '').slice(11, 16), (us[a.uid] || {}).nom || '', (us[a.uid] || {}).identifiant || '', AUDIT_ACTIONS[a.action] || a.action, a.resume || '', a.appareil || '']) });
  const ent = texte ? auditArchiveEntete(texte) : null;
  return (
    <Sheet title="Archive du journal des accès" sub={nom || 'Choisissez un fichier d’archive (.json)'} onClose={onClose} wide footer={<Btn kind="primary" onClick={onClose}>Fermer</Btn>}>
      <div className="space-y-3" data-archive-lire>
        <div className="flex flex-wrap gap-2 items-center"><Btn onClick={() => fileRef.current && fileRef.current.click()} data-archive-fichier>Choisir le fichier…</Btn>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} aria-label="Fichier d’archive du journal" />
          {ent ? <span className="text-sm text-ink2">{ent.n} entrée(s) · du {fmtDate(ent.du)} au {fmtDate(ent.au)}</span> : null}</div>
        {res && !res.ok ? (
          <div className="space-y-2" data-archive-erreur>
            <Notice tone={res.mdpRequis ? 'warn' : 'bad'}>{res.msg}</Notice>
            {res.mdpRequis ? (<form className="flex flex-wrap gap-2 items-end" onSubmit={(e) => { e.preventDefault(); lire(texte, mdp); }}>
              <Field label="Mot de passe de l’archive"><MdpInput value={mdp} onChange={setMdp} label="Mot de passe de l’archive" autoFocus /></Field>
              <Btn kind="primary" type="submit" disabled={busy || !mdp} data-archive-ouvrir>{busy ? 'Déchiffrement…' : 'Ouvrir'}</Btn></form>) : null}
          </div>
        ) : null}
        {c ? (
          <div className="space-y-3" data-archive-contenu>
            <Notice tone={res.empreinteOk ? 'ok' : 'bad'} title={res.empreinteOk ? 'Empreinte vérifiée : l’archive est intacte.' : 'Empreinte différente : l’archive a été modifiée.'}>
              {c.n} entrée(s) du {fmtDate(c.du)} au {fmtDate(c.au)}{c.exploitation ? <> · <span translate="no">{c.exploitation}</span></> : null}{res.registre ? <> · inscrite au registre le {fmtDateHeure(res.registre.le)}</> : <> · absente du registre de cette base</>}
            </Notice>
            <div className="flex flex-wrap gap-2"><input className="inp" style={{ width: 'auto', flex: '1 1 200px' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher dans l’archive" />
              <Btn size="sm" onClick={() => exportRegister(reg(), 'csv', todayISO(), toast)}>⬇ Exporter (CSV)</Btn><Btn size="sm" onClick={() => exportRegister(reg(), 'xlsx', todayISO(), toast)}>⬇ Exporter (Excel)</Btn></div>
            <Tbl rows={L.slice().reverse().slice(0, 500)} empty="Aucune entrée." cols={[
              { h: 'Date', r: (a) => <span className="num whitespace-nowrap text-sm">{fmtDateHeure(a.date)}</span> }, { h: 'Utilisateur', r: (a) => <span translate="no">{qui(a)}</span> },
              { h: 'Action', r: (a) => <Chip>{AUDIT_ACTIONS[a.action] || a.action}</Chip> }, { h: 'Détail', r: (a) => <span className="text-sm">{a.resume}{a.appareil ? <span className="text-xs text-ink2"> · {a.appareil}</span> : null}</span> }]} />
            {L.length > 500 ? <div className="text-sm text-ink2">500 entrées affichées sur {L.length} : exportez pour tout voir.</div> : null}
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
function ArchivesJournalListe() {
  const { db } = useApp(); const A = auditArchivesDe(db); if (!A.length) return null;
  return (
    <div className="mt-4" data-archives-journal>
      <div className="lbl mb-2">Archives du journal des accès ({A.length})</div>
      <Tbl rows={A.slice().reverse()} empty="Aucune archive." cols={[
        { h: 'Archivée le', r: (a) => <span className="num whitespace-nowrap text-sm">{fmtDateHeure(a.le)}</span> }, { h: 'Par', r: (a) => (a.par ? utilisateurNom(db, a.par) : '—') },
        { h: 'Période', r: (a) => <span className="text-sm">du {fmtDate(a.du)} au {fmtDate(a.au)}</span> }, { h: 'Entrées', r: (a) => <span className="num">{a.n}</span> },
        { h: 'Fichier', r: (a) => <span className="text-sm"><span translate="no">{a.nom}</span> <span className="text-xs text-ink2">· {a.chiffre === 'equipe' ? 'clé de l’équipe' : 'mot de passe de l’archive'}</span></span> }]} />
    </div>
  );
}
