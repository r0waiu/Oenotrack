/* ============ DROITS LIMITÉS À UN SITE : interface (0.201.0-alpha.1) ============
   Moteur : 34f-sites-droits.js. « Masqué » : les cuves, pesées, opérations, tâches d'hygiène et emplacements des autres sites ne sont pas
   montrés (listes, plan, choix de cuves, « Ma journée », recherche) ; « lecture seule » : tout est visible, la saisie est grisée avec sa
   raison. Traçabilité, registres et rapports : jamais tronqués (un document officiel partiel serait faux). */
// personne connectée, posée par App à chaque rendu : les listes de choix (contOptions, portionOptions) n'ont pas l'identifiant
const SITES_SESSION = { uid: '' };
const sitesSessionLimite = (db) => sitesLimite(db, SITES_SESSION.uid);
// choix de cuves d'une saisie : « masqué » → sans les cuves des autres sites ; « lecture seule » → montrées, marquées « hors de vos sites »
function sitesFiltrerOptions(db, options, contDe) {
  const L = sitesSessionLimite(db); if (!L) return options;
  const site = (o) => { const cid = contDe ? contDe(o) : o.value; const c = cid && db.contenants.find((x) => x && x.id === cid); return c ? c.siteId : ''; };
  return L.masque ? options.filter((o) => sitePermisL(L, site(o))) : options.map((o) => (sitePermisL(L, site(o)) ? o : { ...o, label: `${o.label} — hors de vos sites`, horsSites: true }));
}
// outils d'un écran : vu (à montrer), raison ('' = saisie permise), ailleurs (aussi sur un site hors des siens)
function useSites() {
  const { db, uid } = useApp();
  return useMemo(() => {
    const L = sitesLimite(db, uid); let Rt = null; const Rf = () => { if (!Rt) { try { Rt = getR(db); } catch (e) { Rt = {}; } } return Rt; };
    const besoinR = (k) => k === 'op' || k === 'pesee' || k === 'prevision' || k === 'lot';
    return {
      L, limite: !!L, masque: !!(L && L.masque), noms: L ? L.ids.map((id) => quaiSiteNom(db, id)).filter(Boolean) : [],
      siteVu: (id) => siteVisibleL(L, id), sitePermis: (id) => sitePermisL(L, id),
      vu: (kind, x) => !L || !L.masque || siteElementVisible(db, L, kind, x, besoinR(kind) ? Rf() : null),
      raison: (kind, x) => (L ? siteRaison(db, L, kind, x, besoinR(kind) ? Rf() : null) : ''),
      ailleurs: (kind, x) => !!L && siteElementAilleurs(db, L, kind, x, besoinR(kind) ? Rf() : null),
    };
  }, [db, uid]);
}
// bandeau discret : les sites de la personne
function SitesBandeau() {
  const sit = useSites(); if (!sit.limite) return null;
  return (
    <div className="wrap pb-2 no-print" data-sites-bandeau={sit.masque ? 'masque' : 'lecture'}>
      <p className="text-xs text-ink2"><span>{sit.noms.length > 1 ? 'Vos sites :' : 'Votre site :'}</span> <b translate="no" data-sites-bandeau-noms="">{sit.noms.length ? sit.noms.join(', ') : '—'}</b> <span>{sit.masque ? '— les autres sites sont masqués ; traçabilité, registres et rapports restent complets.' : '— les autres sites sont en lecture seule.'}</span></p>
    </div>
  );
}
// dans une fiche : « hors de vos sites » avec la raison
function SitesHorsNotice({ kind, x }) {
  const sit = useSites(); const m = x ? sit.raison(kind, x) : ''; if (!m) return null;
  return <div className="mb-3" data-sites-hors={kind}><Notice tone="info" title="Hors de vos sites : lecture seule">{m}</Notice></div>;
}
// mention discrète d'un lot réparti sur plusieurs sites
function SitesAussiAilleurs({ kind, x }) {
  const sit = useSites(); if (!sit.limite || !x || !sit.ailleurs(kind || 'lot', x)) return null;
  return <span className="text-xs text-ink2" data-sites-ailleurs="" title="Ce lot a aussi du vin sur un site hors des vôtres.">aussi sur d’autres sites</span>;
}
// rappel sur les écrans qui ne sont jamais tronqués (traçabilité, registres)
function SitesCompletNote() {
  const sit = useSites(); if (!sit.masque) return null;
  return <p className="mb-3 text-xs text-ink2 no-print" data-sites-complet="">Traçabilité, registres et rapports montrent tous les sites, en lecture : un document partiel serait faux.</p>;
}
// liste des comptes : résumé des sites d'un compte
function SitesResumeCompte({ u }) {
  const { db } = useApp(); const n = sitesLimiteNorm(u && u.sites);
  if (!n || estAdmin(db, u.id)) return <span className="text-sm text-ink2" data-sites-resume="tous">Tous</span>;
  const noms = n.ids.map((id) => quaiSiteNom(db, id)).filter(Boolean);
  return <span className="text-sm" data-sites-resume={n.ailleurs}><span translate="no">{noms.length ? noms.join(', ') : '—'}</span> <Chip>{n.ailleurs === 'masque' ? 'ailleurs masqué' : 'ailleurs en lecture'}</Chip></span>;
}
// fiche d'un compte : « Sites de cette personne » et « Ailleurs »
function SitesPersonneChamps({ value, onChange, profilId }) {
  const { db } = useApp(); const S = quaiSites(db); if (S.length < 2) return null;
  const v = value && Array.isArray(value.ids) ? value : null; const p = profilDe(db, profilId); const admin = !!(p && p.speciaux && p.speciaux.utilisateurs);
  const coche = (id) => !!v && v.ids.includes(id); const basc = (id) => onChange({ ids: coche(id) ? v.ids.filter((x) => x !== id) : [...v.ids, id], ailleurs: v.ailleurs || 'lecture' });
  return (
    <div data-champ="sites" data-sites-personne={v ? 'limite' : 'tous'}>
      <Group label="Sites de cette personne" help="Ses saisies sont limitées à ces sites : cuves, opérations, pesées, hygiène, emplacements de cave. Un mouvement entre deux sites demande les deux.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sites de cette personne">
          <button type="button" className={cx('btn btn-sm', !v && 'btn-primary')} aria-pressed={!v} onClick={() => onChange(null)} data-sites-choix="tous">Tous les sites</button>
          <button type="button" className={cx('btn btn-sm', v && 'btn-primary')} aria-pressed={!!v} onClick={() => { if (!v) onChange({ ids: [], ailleurs: 'lecture' }); }} data-sites-choix="choisis">Certains sites</button>
        </div>
        {v ? <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2" data-sites-cases="">{S.map((s) => <span key={s.id} data-sites-case={s.id} translate="no"><Check checked={coche(s.id)} onChange={() => basc(s.id)} label={s.nom} /></span>)}</div> : null}
      </Group>
      {v ? <div className="mt-3" data-champ="sites.ailleurs"><Group label="Ailleurs (les autres sites)" help={SITES_AILLEURS_AIDE[v.ailleurs === 'masque' ? 'masque' : 'lecture']}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Les autres sites">{SITES_AILLEURS.map(([id, lb]) => <button key={id} type="button" className={cx('btn btn-sm', (v.ailleurs || 'lecture') === id && 'btn-primary')} aria-pressed={(v.ailleurs || 'lecture') === id} onClick={() => onChange({ ...v, ailleurs: id })} data-sites-ailleurs-choix={id}>{lb}</button>)}</div>
      </Group></div> : null}
      {v && admin ? <p className="help mt-2" data-sites-admin="">Ce profil gère les utilisateurs : un administrateur garde toujours tous les sites, ce réglage ne s’applique pas à lui.</p> : null}
      <div className="mt-2" data-sites-honnetete=""><Aide id="sites-droits" resume="Ce que ce réglage fait, et ne fait pas">{SITES_HONNETETE}</Aide></div>
    </div>
  );
}
