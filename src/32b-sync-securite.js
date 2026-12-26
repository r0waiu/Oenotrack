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
   0.199.0-alpha.1 (audit S-07) : suite d'écritures reçue qui remplacerait un mois validé ici → cle 'ecrituresChaine', avec ou sans identifiants.
   0.203.0-alpha.1 (audit L1-02, L3a-08, L3b-03) : settings.qr (adresse écrite dans les QR codes des étiquettes), avec ou sans identifiants.
   Sans identifiants activés sur l'appareil : seulement les clés de SYNC_SENSIBLES_SANS_IDENTIFIANTS. */
const SYNC_SENSIBLES = ['utilisateurs', 'profils', 'settings.securite', 'settings.chiffrement', 'settings.ia', 'settings.experimental', 'settings.qr', 'auditArchives']; // 0.203.0-alpha.1 (audit L1-02, L3a-08, L3b-03) : adresse des étiquettes QR ; 0.86.0-alpha.1 : registre des archives du journal des accès
const SYNC_SENSIBLES_NOMS = { utilisateurs: 'comptes des utilisateurs', profils: 'profils de droits', 'settings.securite': 'réglages de sécurité', 'settings.chiffrement': 'chiffrement de l’équipe',
  'settings.ia': 'assistant IA commun', 'settings.experimental': 'documents expérimentaux', 'settings.qr': 'adresse des étiquettes QR', audit: 'journal des accès', ecrituresChaine: 'mois d’écritures validés' /* 0.199.0-alpha.1 */, auditArchives: 'archives du journal des accès' };
// deux valeurs d'un réglage sensible sont-elles les mêmes ? (adresse des étiquettes : absente = réglage d'origine)
const syncSensibleMeme = (cle, a, b) => canon(a) === canon(b) || (cle === 'settings.qr' && canon(qrReglages({ settings: { qr: a } })) === canon(qrReglages({ settings: { qr: b } })));
const syncSensibleNom = (cle) => SYNC_SENSIBLES_NOMS[cle] || cle;
function syncSensibleLire(db, cle) { const [a, b] = String(cle).split('.'); const x = db ? db[a] : undefined; return b ? (x && typeof x === 'object' && !Array.isArray(x) ? x[b] : undefined) : x; }
function syncSensibleEcrire(db, cle, v) {
  const [a, b] = String(cle).split('.');
  if (!b) { if (v === undefined) delete db[a]; else db[a] = v; return; }
  db[a] = { ...(db[a] && typeof db[a] === 'object' ? db[a] : {}) }; if (v === undefined) delete db[a][b]; else db[a][b] = v;
}
// journal des accès : celui de l'appareil gardé tel quel, entrées reçues ajoutées (sans doublon), jamais d'effacement
// 0.66.0-alpha.4 : un même n° pour deux entrées différentes (compteur revenu en arrière, ou deux appareils) n'est pas une réécriture :
// les deux entrées sont gardées ; celle dont la date (puis le contenu) vient en premier garde le n°, l'autre reçoit un n° tiré de son
// contenu (`<n°>-r<empreinte>`), le même sur tous les appareils. Seule une entrée de même n° et de même date au contenu changé est une
// réécriture (mise en attente comme avant). Rien n'est jamais retiré du journal.
const auditContenu = (x) => { const c = { ...(x || {}) }; delete c.id; return canon(c); };
const auditRang = (x) => `${String((x && x.date) || '')}|${auditContenu(x)}`;
const auditIdRenomme = (x) => `${String(x.id)}-r${hash36(auditContenu(x))}`;
// journal d'un seul appareil : n° en double réparés (copies identiques réunies, entrées différentes gardées sous un n° tiré de leur contenu)
function auditDoublonsReparer(L) {
  const A = (Array.isArray(L) ? L : []).filter((x) => x && typeof x === 'object'); const groupes = new Map();
  A.forEach((x) => { if (!x.id) return; if (!groupes.has(x.id)) groupes.set(x.id, []); groupes.get(x.id).push(x); });
  if ([...groupes.values()].every((g) => g.length < 2)) return { liste: A, n: 0 };
  const garde = new Map(); groupes.forEach((g, id) => { if (g.length > 1) garde.set(id, g.slice().sort((p, q) => (auditRang(p) < auditRang(q) ? -1 : auditRang(p) > auditRang(q) ? 1 : 0))[0]); });
  const ids = new Set(A.map((x) => x.id).filter(Boolean)); const vus = new Set(); const out = []; let n = 0;
  A.forEach((x) => {
    if (!x.id || !garde.has(x.id)) { out.push(x); return; }
    const k = `${x.id}|${auditContenu(x)}`; if (vus.has(k)) { n += 1; return; } vus.add(k); // copie identique
    if (garde.get(x.id) === x || auditContenu(garde.get(x.id)) === auditContenu(x)) { out.push(x); return; }
    const id = auditIdRenomme(x); if (ids.has(id)) { n += 1; return; } ids.add(id); out.push({ ...x, id }); n += 1;
  });
  return { liste: out, n };
}
// normalizeDb : journal réparé ; attente « journal des accès » ramenée aux vraies réécritures (même n°, même date, contenu changé)
function auditJournalReparer(db) {
  if (!db || !Array.isArray(db.audit)) return db;
  const r = auditDoublonsReparer(db.audit); if (r.n) db.audit = r.liste;
  const Q = db.meta && Array.isArray(db.meta.syncQuarantaine) ? db.meta.syncQuarantaine : null;
  const i = Q ? Q.findIndex((q) => q && q.cle === 'audit') : -1;
  if (i >= 0) {
    const par = new Map(db.audit.filter((x) => x && x.id).map((x) => [x.id, x])); const contenus = new Set(db.audit.map(auditContenu));
    const modif = (Q[i].modif || []).filter((x) => { if (!x || contenus.has(auditContenu(x))) return false; const l = par.get(x.id); return !!l && String(l.date || '') === String(x.date || ''); });
    if (!modif.length && !Q[i].suppr) { db.meta = { ...db.meta, syncQuarantaine: Q.filter((_, k) => k !== i) }; if (!db.meta.syncQuarantaine.length) delete db.meta.syncQuarantaine; }
    else if (modif.length !== (Q[i].modif || []).length) db.meta = { ...db.meta, syncQuarantaine: Q.map((q, k) => (k === i ? { ...q, modif } : q)) };
  }
  return db;
}
// 0.86.0-alpha.1 : o.archives = empreintes archivées ici (jamais rajoutées) · o.ailleurs = archivées sur l'appareil d'origine du fichier reçu
// (pas encore acceptées ici : gardées, jamais comptées comme « retirées ailleurs »)
function syncAuditReunir(local, recu, o) {
  const arch = (o && o.archives) || null; const ail = (o && o.ailleurs) || null; const archivee = (x) => !!(arch && arch.size && arch.has(auditArchiveCle(x))); const ailleurs = (x) => !!(ail && ail.size && ail.has(auditArchiveCle(x)));
  const A = auditDoublonsReparer(local).liste.filter((x) => !archivee(x)); const R = auditDoublonsReparer(recu).liste.filter((x) => !archivee(x) && !ailleurs(x));
  const idx = new Map(A.map((x, i) => [x.id, i]).filter((p) => p[0])); const contenus = new Set(A.map(auditContenu));
  const ajout = []; const modif = []; const ajouter = (x) => { const c = auditContenu(x); if (contenus.has(c) && idx.has(x.id)) return; if (idx.has(x.id)) return; idx.set(x.id, -1); contenus.add(c); ajout.push(x); };
  R.forEach((x) => {
    if (!x.id) return; const i = idx.get(x.id); const l = i >= 0 ? A[i] : i === -1 ? ajout.find((y) => y.id === x.id) : null;
    if (!l) { if (!contenus.has(auditContenu(x))) ajouter(x); return; }
    if (canon(l) === canon(x)) return;
    if (String(l.date || '') === String(x.date || '')) { modif.push(x); return; } // même n°, même date : réécriture faite ailleurs
    if (contenus.has(auditContenu(x))) return; // déjà gardée ici sous un autre n°
    if (i >= 0 && auditRang(x) < auditRang(l)) { const r = { ...l, id: auditIdRenomme(l) }; A[i] = x; contenus.add(auditContenu(x)); if (!idx.has(r.id)) ajouter(r); }
    else ajouter({ ...x, id: auditIdRenomme(x) });
  });
  const idsR = new Set(R.map((x) => x.id).filter(Boolean)); const contR = new Set(R.map(auditContenu));
  const suppr = A.filter((x) => x.id && !idsR.has(x.id) && !contR.has(auditContenu(x)) && !ailleurs(x)).length;
  const liste = [...A, ...ajout].map((x, i) => ({ x, i })).sort((p, q) => (String(p.x.date || '') < String(q.x.date || '') ? -1 : String(p.x.date || '') > String(q.x.date || '') ? 1 : p.i - q.i)).map((p) => p.x);
  return { liste, ajout: ajout.length, modif, suppr };
}
const syncQuarantaineDe = (db) => (db && db.meta && Array.isArray(db.meta.syncQuarantaine) ? db.meta.syncQuarantaine.filter((q) => q && typeof q === 'object' && q.id && q.cle) : []);
/**
 * B : base commune (ou null) · L : base de l'appareil avant la fusion · nd : base fusionnée (modifiée en place) · R : base reçue
 * o : { le, source } → { n, cles } (n = changements mis en attente par cette fusion)
 */
// 0.87.0-alpha.1 (audit S-m13) : sans identifiants sur cet appareil, seuls l'activation des identifiants (settings.securite qui passe à
// actif : un compte administrateur venu d'ailleurs prendrait la main) et un changement du chiffrement de l'équipe sont mis en attente —
// acceptés ou refusés par la personne de cet appareil (Sauvegarde & Drive) ; le reste est fusionné comme avant
const SYNC_SENSIBLES_SANS_IDENTIFIANTS = ['settings.securite', 'settings.chiffrement', 'settings.qr']; // 0.203.0-alpha.1 : adresse des étiquettes QR aussi
function syncQuarantaine(B, L, nd, R, o) {
  const out = { n: 0, cles: [] }; if (!L || !nd) return out;
  const div = typeof ecrDivergence === 'function' ? ecrDivergence(L, nd) : null; // 0.199.0-alpha.1 (audit S-07) : un mois validé ici serait remplacé
  const secu = securiteActive(L); if (!div && !secu && !securiteActive(nd) && ['settings.chiffrement', 'settings.qr'].every((c) => syncSensibleMeme(c, syncSensibleLire(L, c), syncSensibleLire(nd, c))) && !syncQuarantaineDe(L).length) return out;
  const le = (o && o.le) || new Date().toISOString(); const source = String((o && o.source) || '').slice(0, 120);
  let Q = syncQuarantaineDe(L).map((q) => ({ ...q }));
  { const i = Q.findIndex((q) => q.cle === 'ecrituresChaine'); if (!div) { if (i >= 0) Q.splice(i, 1); } else {
    const recu = clone({ blocs: div.blocs, refus: div.refus }); const q = { id: `sq${hash36(`ecrituresChaine|${div.blocs.map((b) => b.h).sort().join(' ')}|${div.refus.join(' ')}`)}`, cle: 'ecrituresChaine', recu, avant: null, mois: div.mois, le, source };
    if (i < 0 || Q[i].id !== q.id) { if (i >= 0) Q[i] = q; else Q.push(q); out.n += 1; out.cles.push('ecrituresChaine'); } ecrDivergenceRetenir(L, nd); } }
  const archL = typeof auditArchivesCles === 'function' ? auditArchivesCles(L) : null; // 0.86.0-alpha.1 : archives d'ici et reçues (avant que le registre d'ici soit remis)
  const archAil = typeof auditArchivesCles === 'function' ? new Set([...auditArchivesCles(nd), ...(R ? auditArchivesCles(R) : [])]) : null;
  let Ln = null; const memeQueL = (cle, vN) => { if (syncSensibleMeme(cle, syncSensibleLire(L, cle), vN)) return true; if (!Ln) { try { Ln = normalizeDb(clone(L)); } catch (e) { Ln = L; } } return canon(syncSensibleLire(Ln, cle)) === canon(vN); }; // valeurs complétées par normalizeDb : pas un changement
  SYNC_SENSIBLES.forEach((cle) => {
    if (!secu && !SYNC_SENSIBLES_SANS_IDENTIFIANTS.includes(cle)) return;
    const vL = syncSensibleLire(L, cle); const vN = syncSensibleLire(nd, cle);
    if (!secu && cle === 'settings.securite' && !securiteActive(nd)) { const i0 = Q.findIndex((q) => q.cle === cle); if (i0 >= 0 && R && canon(syncSensibleLire(R, cle)) !== canon(Q[i0].recu)) Q.splice(i0, 1); return; } // identifiants toujours inactifs : réglages fusionnés
    const i = Q.findIndex((q) => q.cle === cle);
    if (memeQueL(cle, vN)) { // rien de nouveau : une attente devenue sans objet (le Drive ne porte plus cette version) est retirée
      if (i >= 0 && R && canon(syncSensibleLire(R, cle)) !== canon(Q[i].recu)) Q.splice(i, 1);
      return;
    }
    const q = { id: `sq${hash36(`${cle}|${canon(vN)}`)}`, cle, recu: vN === undefined ? null : clone(vN), ...(vN === undefined ? { absent: true } : {}), avant: vL === undefined ? null : clone(vL), le, source };
    if (i >= 0) Q[i] = q; else Q.push(q);
    syncSensibleEcrire(nd, cle, vL === undefined ? undefined : clone(vL)); out.n += 1; out.cles.push(cle);
  });
  if (!secu) { nd.meta = { ...(nd.meta || {}) }; if (Q.length) nd.meta.syncQuarantaine = Q; else delete nd.meta.syncQuarantaine; return out; }
  // journal des accès : entrées reçues ajoutées ; modifications et retraits faits ailleurs jamais appliqués (notés en attente)
  const a = syncAuditReunir(L.audit, nd.audit, { archives: archL, ailleurs: archAil }); nd.audit = a.liste;
  if (!a.modif.length && !a.suppr) { const i = Q.findIndex((q) => q.cle === 'audit'); if (i >= 0) Q.splice(i, 1); } // 0.66.0-alpha.4 : plus rien à signaler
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
  Q.forEach((q) => {
    if (q.cle === 'ecrituresChaine') { ecrSyncReunir(out, db, { ecrituresChaine: clone((q.recu || {}).blocs || []) }); return; } // 0.199.0-alpha.1 : la suite reçue reste dans le dossier
    if (q.cle === 'audit' || !SYNC_SENSIBLES.includes(q.cle)) return; const cur = syncSensibleLire(db, q.cle);
    if (canon(cur) === canon(q.avant === null ? undefined : q.avant) || canon(cur) === canon(q.avant)) { syncSensibleEcrire(out, q.cle, q.absent ? undefined : clone(q.recu)); return; }
    // 0.69.0-alpha.1 : changé ici depuis la mise en attente (connexion, empreinte du mot de passe recalculée…) → la version envoyée réunit
    // les deux (avant : celle de l'appareil seule, et une clé d'accès ajoutée sur un autre appareil disparaissait du dossier partagé
    // pendant qu'elle attendait la décision d'un administrateur) ; rien n'est appliqué ici sans cette décision
    if (q.absent) return; try { const v = syncReunirCle(q.cle, q.avant, cur, q.recu); if (v !== undefined) syncSensibleEcrire(out, q.cle, clone(v)); } catch (e) { /* version de l'appareil envoyée */ }
  });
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
    if (q.cle === 'ecrituresChaine') ecrDivergenceDecider(db, q.recu, true); // 0.199.0-alpha.1
    else if (q.cle === 'audit') { (q.modif || []).forEach((x) => { const i = (db.audit || []).findIndex((y) => y && y.id === x.id); if (i >= 0) db.audit[i] = clone(x); }); } // retraits : jamais appliqués
    else {
      const cur = syncSensibleLire(db, q.cle); const recu = q.absent ? undefined : q.recu;
      const v = canon(cur) === canon(q.avant === null ? undefined : q.avant) || canon(cur) === canon(q.avant) ? (recu === undefined ? undefined : clone(recu)) : syncReunirCle(q.cle, q.avant, cur, recu);
      syncSensibleEcrire(db, q.cle, v === undefined ? undefined : clone(v));
      if (q.cle === 'auditArchives' && typeof auditArchivesAppliquer === 'function') auditArchivesAppliquer(db); // 0.86.0-alpha.1 : entrées archivées ailleurs retirées d'ici
    }
  }
  if (!accepter && q.cle === 'ecrituresChaine') ecrDivergenceDecider(db, q.recu, false); // 0.199.0-alpha.1 : gardée, écartée
  db.meta = db.meta || {}; const reste = Q.filter((x) => x.id !== id); if (reste.length) db.meta.syncQuarantaine = reste; else delete db.meta.syncQuarantaine;
  auditAjouter(db, { uid: uid || '', action: 'securite', type: 'synchronisation', cibleId: q.cle, resume: `Changement reçu par synchronisation ${accepter ? 'accepté' : 'refusé'} : ${syncSensibleNom(q.cle)}${q.cle === 'settings.qr' ? ` (${qrAdresseTexte(q.avant)} → ${qrAdresseTexte(q.recu)})` : ''}${q.source ? ` (${q.source})` : ''}` });
  return okr({ cle: q.cle });
}
const syncQuarantaineAccepter = (db, id, uid) => syncQuarantaineDecider(db, id, uid, true);
const syncQuarantaineRefuser = (db, id, uid) => syncQuarantaineDecider(db, id, uid, false);
// résumé lisible d'un changement en attente : liste de morceaux (chacun traduit à part)
function syncQuarantaineResume(q) {
  if (!q) return [];
  if (q.cle === 'audit') return [q.modif && q.modif.length ? `${q.modif.length} entrée(s) du journal réécrite(s) ailleurs` : '', q.suppr ? `${q.suppr} entrée(s) retirée(s) ailleurs, gardées ici` : ''].filter(Boolean);
  if (q.cle === 'ecrituresChaine') { const B = ((q.recu || {}).blocs || []).filter(Boolean); return [`remplacerait la validation faite ici : ${(q.mois || []).map(ecrMoisTexte).join(', ')}`, B.length ? `suite reçue : ${B.length} bloc(s), ${sum(B, (b) => num(b.nb))} écriture(s)` : 'suite de cet appareil refusée ailleurs']; } // 0.199.0-alpha.1
  if (q.cle === 'utilisateurs' || q.cle === 'profils') {
    const A = Array.isArray(q.avant) ? q.avant : []; const R = Array.isArray(q.recu) ? q.recu : []; const d = diffParId(A, R); const nom = (x) => (x && (x.identifiant || x.nom)) || '?';
    const out = [d.cree.length ? `ajout : ${d.cree.map(nom).join(', ')}` : '', d.modif.length ? `modification : ${d.modif.map((x) => nom(x.apres)).join(', ')}` : '', d.suppr.length ? `retrait : ${d.suppr.map(nom).join(', ')}` : ''].filter(Boolean);
    return out.length ? out : ['ordre modifié'];
  }
  if (q.cle === 'auditArchives') { const A = new Set((Array.isArray(q.avant) ? q.avant : []).map((x) => x && x.id)); const nv = (Array.isArray(q.recu) ? q.recu : []).filter((x) => x && !A.has(x.id)); return nv.length ? nv.map((x) => `archivage : ${num(x.n)} entrée(s) du ${fmtDate(x.du)} au ${fmtDate(x.au)}`) : ['registre modifié']; }
  if (q.cle === 'settings.chiffrement') { const a = (q.avant || {}).actif; const r = (q.recu || {}).actif; return [a && !r ? 'désactivation du chiffrement de l’équipe' : !a && r ? 'activation du chiffrement de l’équipe' : 'mot de passe de l’équipe changé']; }
  if (q.cle === 'settings.securite') { const a = (q.avant || {}).actif; const r = (q.recu || {}).actif; return [a && !r ? 'désactivation des identifiants' : 'réglages de sécurité modifiés']; }
  if (q.cle === 'settings.qr') return [`adresse d’avant : ${qrAdresseTexte(q.avant)}`, `adresse reçue : ${qrAdresseTexte(q.recu)}`]; // 0.203.0-alpha.1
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
  g.audit = syncAuditReunir(av.audit, nd.audit, { archives: typeof auditArchivesCles === 'function' ? auditArchivesCles(g) : null }).liste;
  g.meta.seq = Math.max(num(g.meta.seq), num(av.meta && av.meta.seq)); idsSeqPlancher(g); // 0.66.0-alpha.4 : jamais un n° déjà donné ici
  const Q = syncQuarantaineDe(av); if (!admin && Q.length) g.meta.syncQuarantaine = clone(Q); else delete g.meta.syncQuarantaine;
  return g;
}
