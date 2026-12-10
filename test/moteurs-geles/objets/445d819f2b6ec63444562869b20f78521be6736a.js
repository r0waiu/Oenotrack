/* ============ SYNCHRONISATION — CHANGEMENTS DE SÉCURITÉ EN ATTENTE, RESTAURATION ET ADOPTION (0.58.0-alpha.2, audit A1 à A3) ============
   Quand les identifiants sont activés sur cet appareil, un fichier de synchronisation (Drive, dossier partagé, fichier déposé) ne peut
   plus changer seul la sécurité : comptes (utilisateurs), profils de droits, settings.securite, settings.chiffrement, settings.ia,
   settings.experimental, ni effacer ou réécrire le journal des accès (audit).
   - syncQuarantaine(B, L, nd, R, o) : après la fusion, les valeurs de cet appareil sont gardées pour ces clés, la version reçue est mise en
     attente dans nd.meta.syncQuarantaine = [{ id, cle, recu, avant, le, source }] (meta propre à l'appareil : jamais envoyée, voir
     syncSortie ; jamais reprise d'un fichier reçu, voir syncFusion) ; journal des accès : entrées reçues ajoutées, jamais effacées
     (entrées modifiées ou retirées ailleurs : notées en attente, cle 'audit') ;
   - syncSortie(L) : base envoyée aux autres appareils — pour une clé en attente encore inchangée ici, la version du Drive est renvoyée telle
     quelle (le changement reçu n'est ni appliqué ici ni annulé là-bas tant qu'un administrateur n'a pas décidé) ;
   - syncQuarantaineAccepter / syncQuarantaineRefuser(db, id, uid) : décision d'un administrateur, tracée au journal des accès ;
   - securiteRestaurer(av, nd, { admin }) : restauration d'une sauvegarde ou adoption d'un dossier — par un non-administrateur, la sécurité
     de l'appareil est gardée et le journal reçu s'ajoute au journal actuel.
   Sans identifiants activés sur l'appareil (premier rattachement d'un nouveau poste…) : rien n'est mis en attente. */
const SYNC_SENSIBLES = ['utilisateurs', 'profils', 'settings.securite', 'settings.chiffrement', 'settings.ia', 'settings.experimental'];
const SYNC_SENSIBLES_NOMS = { utilisateurs: 'comptes des utilisateurs', profils: 'profils de droits', 'settings.securite': 'réglages de sécurité', 'settings.chiffrement': 'chiffrement de l’équipe',
  'settings.ia': 'assistant IA commun', 'settings.experimental': 'documents expérimentaux', audit: 'journal des accès' };
const syncSensibleNom = (cle) => SYNC_SENSIBLES_NOMS[cle] || cle;
function syncSensibleLire(db, cle) { const [a, b] = String(cle).split('.'); const x = db ? db[a] : undefined; return b ? (x && typeof x === 'object' && !Array.isArray(x) ? x[b] : undefined) : x; }
function syncSensibleEcrire(db, cle, v) {
  const [a, b] = String(cle).split('.');
  if (!b) { if (v === undefined) delete db[a]; else db[a] = v; return; }
  db[a] = { ...(db[a] && typeof db[a] === 'object' ? db[a] : {}) }; if (v === undefined) delete db[a][b]; else db[a][b] = v;
}
// journal des accès : celui de l'appareil gardé tel quel, entrées reçues ajoutées (sans doublon), jamais d'effacement
function syncAuditReunir(local, recu) {
  const A = (Array.isArray(local) ? local : []).filter((x) => x && typeof x === 'object'); const par = new Map(A.filter((x) => x.id).map((x) => [x.id, x]));
  const R = (Array.isArray(recu) ? recu : []).filter((x) => x && typeof x === 'object'); const ids = new Set(R.filter((x) => x.id).map((x) => x.id));
  const ajout = []; const modif = [];
  R.forEach((x) => { if (!x.id) return; const l = par.get(x.id); if (!l) { ajout.push(x); par.set(x.id, x); } else if (canon(l) !== canon(x)) modif.push(x); });
  const suppr = A.filter((x) => x.id && !ids.has(x.id)).length;
  const liste = [...A, ...ajout].map((x, i) => ({ x, i })).sort((p, q) => (String(p.x.date || '') < String(q.x.date || '') ? -1 : String(p.x.date || '') > String(q.x.date || '') ? 1 : p.i - q.i)).map((p) => p.x);
  return { liste, ajout: ajout.length, modif, suppr };
}
const syncQuarantaineDe = (db) => (db && db.meta && Array.isArray(db.meta.syncQuarantaine) ? db.meta.syncQuarantaine.filter((q) => q && typeof q === 'object' && q.id && q.cle) : []);
/**
 * B : base commune (ou null) · L : base de l'appareil avant la fusion · nd : base fusionnée (modifiée en place) · R : base reçue
 * o : { le, source } → { n, cles } (n = changements mis en attente par cette fusion)
 */
function syncQuarantaine(B, L, nd, R, o) {
  const out = { n: 0, cles: [] }; if (!L || !nd || !securiteActive(L)) return out;
  const le = (o && o.le) || new Date().toISOString(); const source = String((o && o.source) || '').slice(0, 120);
  let Q = syncQuarantaineDe(L).map((q) => ({ ...q }));
  let Ln = null; const memeQueL = (cle, vN) => { if (canon(syncSensibleLire(L, cle)) === canon(vN)) return true; if (!Ln) { try { Ln = normalizeDb(clone(L)); } catch (e) { Ln = L; } } return canon(syncSensibleLire(Ln, cle)) === canon(vN); }; // valeurs complétées par normalizeDb : pas un changement
  SYNC_SENSIBLES.forEach((cle) => {
    const vL = syncSensibleLire(L, cle); const vN = syncSensibleLire(nd, cle);
    const i = Q.findIndex((q) => q.cle === cle);
    if (memeQueL(cle, vN)) { // rien de nouveau : une attente devenue sans objet (le Drive ne porte plus cette version) est retirée
      if (i >= 0 && R && canon(syncSensibleLire(R, cle)) !== canon(Q[i].recu)) Q.splice(i, 1);
      return;
    }
    const q = { id: `sq${hash36(`${cle}|${canon(vN)}`)}`, cle, recu: vN === undefined ? null : clone(vN), ...(vN === undefined ? { absent: true } : {}), avant: vL === undefined ? null : clone(vL), le, source };
    if (i >= 0) Q[i] = q; else Q.push(q);
    syncSensibleEcrire(nd, cle, vL === undefined ? undefined : clone(vL)); out.n += 1; out.cles.push(cle);
  });
  // journal des accès : entrées reçues ajoutées ; modifications et retraits faits ailleurs jamais appliqués (notés en attente)
  const a = syncAuditReunir(L.audit, nd.audit); nd.audit = a.liste;
  if (a.modif.length || a.suppr) {
    const i = Q.findIndex((q) => q.cle === 'audit'); const prec = i >= 0 ? Q[i] : null; const m = new Map(((prec && prec.modif) || []).map((x) => [x.id, x])); a.modif.forEach((x) => m.set(x.id, clone(x)));
    const q = { id: `sq${hash36(`audit|${le}|${a.suppr}|${a.modif.length}`)}`, cle: 'audit', modif: [...m.values()].slice(-200), suppr: Math.max(a.suppr, (prec && prec.suppr) || 0), le, source };
    if (i >= 0) Q[i] = q; else Q.push(q); out.n += 1; out.cles.push('audit');
  }
  nd.meta = { ...(nd.meta || {}) }; if (Q.length) nd.meta.syncQuarantaine = Q; else delete nd.meta.syncQuarantaine;
  return out;
}
// base qui quitte l'appareil : sans la liste d'attente ; une clé en attente encore inchangée ici repart avec la version du Drive
function syncSortie(db) {
  if (!db || !db.meta || !('syncQuarantaine' in db.meta)) return db;
  const Q = syncQuarantaineDe(db); const out = { ...db, meta: { ...db.meta } }; delete out.meta.syncQuarantaine;
  Q.forEach((q) => { if (q.cle === 'audit' || !SYNC_SENSIBLES.includes(q.cle)) return; if (canon(syncSensibleLire(db, q.cle)) === canon(q.avant === null ? undefined : q.avant) || canon(syncSensibleLire(db, q.cle)) === canon(q.avant)) syncSensibleEcrire(out, q.cle, q.absent ? undefined : clone(q.recu)); });
  return out;
}
// réunion à trois voies d'une clé sensible modifiée ici depuis la mise en attente : la version reçue l'emporte en cas de conflit
function syncReunirCle(cle, avant, cur, recu) {
  const [a, b] = String(cle).split('.'); const env = (v) => (b ? { [a]: { [b]: v } } : { [a]: v });
  const f = syncFusion(env(avant === null ? undefined : avant), env(cur), env(recu), { gagnant: 'drive' }); return syncSensibleLire(f.db, cle);
}
function syncQuarantaineDecider(db, id, uid, accepter) {
  if (securiteActive(db) && !estAdmin(db, uid)) return fail('Seul un administrateur connecté peut décider d’un changement de sécurité reçu par synchronisation.');
  const Q = syncQuarantaineDe(db); const q = Q.find((x) => x.id === id); if (!q) return fail('Changement en attente introuvable (déjà traité sur cet appareil ?).');
  if (accepter) {
    if (q.cle === 'audit') { (q.modif || []).forEach((x) => { const i = (db.audit || []).findIndex((y) => y && y.id === x.id); if (i >= 0) db.audit[i] = clone(x); }); } // retraits : jamais appliqués
    else {
      const cur = syncSensibleLire(db, q.cle); const recu = q.absent ? undefined : q.recu;
      const v = canon(cur) === canon(q.avant === null ? undefined : q.avant) || canon(cur) === canon(q.avant) ? (recu === undefined ? undefined : clone(recu)) : syncReunirCle(q.cle, q.avant, cur, recu);
      syncSensibleEcrire(db, q.cle, v === undefined ? undefined : clone(v));
    }
  }
  db.meta = db.meta || {}; const reste = Q.filter((x) => x.id !== id); if (reste.length) db.meta.syncQuarantaine = reste; else delete db.meta.syncQuarantaine;
  auditAjouter(db, { uid: uid || '', action: 'securite', type: 'synchronisation', cibleId: q.cle, resume: `Changement reçu par synchronisation ${accepter ? 'accepté' : 'refusé'} : ${syncSensibleNom(q.cle)}${q.source ? ` (${q.source})` : ''}` });
  return okr({ cle: q.cle });
}
const syncQuarantaineAccepter = (db, id, uid) => syncQuarantaineDecider(db, id, uid, true);
const syncQuarantaineRefuser = (db, id, uid) => syncQuarantaineDecider(db, id, uid, false);
// résumé lisible d'un changement en attente : liste de morceaux (chacun traduit à part)
function syncQuarantaineResume(q) {
  if (!q) return [];
  if (q.cle === 'audit') return [q.modif && q.modif.length ? `${q.modif.length} entrée(s) du journal réécrite(s) ailleurs` : '', q.suppr ? `${q.suppr} entrée(s) retirée(s) ailleurs, gardées ici` : ''].filter(Boolean);
  if (q.cle === 'utilisateurs' || q.cle === 'profils') {
    const A = Array.isArray(q.avant) ? q.avant : []; const R = Array.isArray(q.recu) ? q.recu : []; const d = diffParId(A, R); const nom = (x) => (x && (x.identifiant || x.nom)) || '?';
    const out = [d.cree.length ? `ajout : ${d.cree.map(nom).join(', ')}` : '', d.modif.length ? `modification : ${d.modif.map((x) => nom(x.apres)).join(', ')}` : '', d.suppr.length ? `retrait : ${d.suppr.map(nom).join(', ')}` : ''].filter(Boolean);
    return out.length ? out : ['ordre modifié'];
  }
  if (q.cle === 'settings.chiffrement') { const a = (q.avant || {}).actif; const r = (q.recu || {}).actif; return [a && !r ? 'désactivation du chiffrement de l’équipe' : !a && r ? 'activation du chiffrement de l’équipe' : 'mot de passe de l’équipe changé']; }
  if (q.cle === 'settings.securite') { const a = (q.avant || {}).actif; const r = (q.recu || {}).actif; return [a && !r ? 'désactivation des identifiants' : 'réglages de sécurité modifiés']; }
  return ['réglage modifié'];
}
/**
 * restauration d'une sauvegarde, adoption d'un dossier ou remplacement par le fichier du Drive :
 * av : base de l'appareil · nd : base reçue · o.admin : l'utilisateur connecté est administrateur
 * — non-administrateur : comptes, profils, sécurité, chiffrement, assistant IA commun et documents expérimentaux de l'appareil gardés ;
 * — dans tous les cas : journal des accès reçu ajouté à celui de l'appareil (jamais effacé), liste d'attente jamais reprise du fichier.
 */
function securiteRestaurer(av, nd, o) {
  if (!av || !nd || !securiteActive(av)) return nd;
  const admin = !!(o && o.admin); const g = { ...nd, settings: { ...(nd.settings || {}) }, meta: { ...(nd.meta || {}) } };
  if (!admin || !securiteActive(nd)) {
    const cles = admin ? ['utilisateurs', 'profils', 'settings.securite'] : SYNC_SENSIBLES; // administrateur, base sans identifiants : comptes de l'appareil gardés (comme avant)
    cles.forEach((cle) => { const v = syncSensibleLire(av, cle); syncSensibleEcrire(g, cle, v === undefined ? undefined : clone(v)); });
  }
  g.audit = syncAuditReunir(av.audit, nd.audit).liste;
  const Q = syncQuarantaineDe(av); if (!admin && Q.length) g.meta.syncQuarantaine = clone(Q); else delete g.meta.syncQuarantaine;
  return g;
}
