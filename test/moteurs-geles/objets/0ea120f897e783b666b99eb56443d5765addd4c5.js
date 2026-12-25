/* ============ FÛTS ET CAISSES-PALETTES PRÊTÉS, CONSIGNÉS OU LOUÉS (0.199.0-alpha.1) ============
   Le strict nécessaire : ce qui est parti ou venu d'ailleurs, chez qui, depuis quand, pour quand, et rendu ou non. Aucun montant.
   db.materielPrete = [{ id, contenantId? | (libelle, nb), sens: recu (à rendre) | donne (à récupérer), type: prete | consigne | loue,
     partenaireId?, tiers?, date, retourPrevu?, renduLe?, renduPar?, notes?, par, le, maj? }]
   Un contenant n'a qu'un prêt en cours à la fois. « Ma journée » rappelle un retour dont la date est arrivée. */
const MP_TYPES = [['prete', 'Prêté'], ['consigne', 'Consigné'], ['loue', 'Loué']];
const MP_SENS = [['recu', 'À rendre'], ['donne', 'À récupérer']];
const mpTypeNom = (t) => (MP_TYPES.find((x) => x[0] === t) || MP_TYPES[0])[1];
const mpSensNom = (s) => (MP_SENS.find((x) => x[0] === s) || MP_SENS[0])[1];
const MP_MAX = 5000;
const mpTous = (db) => (Array.isArray(db && db.materielPrete) ? db.materielPrete : []).filter((x) => x && x.id);
const mpDe = (db, id) => mpTous(db).find((x) => x.id === id) || null;
const mpEnCours = (db, cid) => mpTous(db).find((x) => x.contenantId === cid && !x.renduLe) || null;
const mpTiers = (db, x) => (x.partenaireId ? apporteurName(db, x.partenaireId) : x.tiers || '');
const mpNom = (db, x) => (x.contenantId ? contName(db, x.contenantId) : `${x.nb > 1 ? `${fmt(x.nb)} × ` : ''}${x.libelle || ''}`);
// état d'un prêt : rendu | retard (date passée) | jour (aujourd'hui) | encours
const mpEtat = (x, jour) => { const j = jour || todayISO(); return x.renduLe ? 'rendu' : !isoOK(x.retourPrevu) ? 'encours' : x.retourPrevu < j ? 'retard' : x.retourPrevu === j ? 'jour' : 'encours'; };
const MP_ETATS = { rendu: ['rendu', 'ok'], retard: ['date passée', 'bad'], jour: ['aujourd’hui', 'warn'], encours: ['en cours', ''] };
function mpSave(db, s, id, uid, maintenant) {
  s = s || {}; const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n); const old = id ? mpDe(db, id) : null; if (id && !old) return fail('Prêt introuvable.');
  const cid = s.contenantId || ''; const libelle = cid ? '' : t(s.libelle, 80); const c = cid ? (db.contenants || []).find((x) => x && x.id === cid) : null;
  if (cid && !c) return fail('Contenant introuvable.', { champ: 'contenantId' }); if (!cid && !libelle) return fail('Indiquez le matériel (ex. caisses-palettes).', { champ: 'libelle' });
  const nb = cid ? 1 : s.nb == null || s.nb === '' ? 1 : num(s.nb); if (!Number.isInteger(nb) || nb < 1 || nb > 100000) return fail('Nombre : un entier supérieur à 0.', { champ: 'nb' });
  if (!MP_TYPES.some((x) => x[0] === s.type)) return fail('Choisissez : prêté, consigné ou loué.', { champ: 'type' });
  const pid = s.partenaireId || ''; const tiers = pid ? '' : t(s.tiers, 120); if (pid && !(db.apporteurs || []).some((x) => x && x.id === pid)) return fail('Partenaire introuvable.', { champ: 'partenaireId' });
  if (!pid && !tiers) return fail('Indiquez à qui ou par qui.', { champ: 'partenaireId' });
  if (!isoValide(s.date)) return fail('Date invalide.', { champ: 'date' }); if (s.retourPrevu && !isoValide(s.retourPrevu)) return fail('Date invalide.', { champ: 'retourPrevu' });
  if (s.retourPrevu && s.retourPrevu < s.date) return fail('Le retour prévu est avant le départ.', { champ: 'retourPrevu' });
  const autre = cid ? mpEnCours(db, cid) : null; if (autre && autre.id !== id && !(old && old.renduLe)) return fail(`« ${contName(db, cid)} » a déjà un prêt en cours : notez d’abord son retour.`, { champ: 'contenantId' });
  const le = maintenant || new Date().toISOString(); const champs = { ...(cid ? { contenantId: cid } : { libelle, nb }), sens: s.sens === 'donne' ? 'donne' : 'recu', type: s.type, ...(pid ? { partenaireId: pid } : { tiers }), date: s.date, retourPrevu: s.retourPrevu || '', notes: t(s.notes, 1000) };
  if (old) { ['contenantId', 'libelle', 'nb', 'partenaireId', 'tiers'].forEach((k) => { if (!(k in champs)) delete old[k]; }); Object.assign(old, champs, { maj: le }); return okr({ id }); }
  if (!Array.isArray(db.materielPrete)) db.materielPrete = []; if (db.materielPrete.length >= MP_MAX) return fail(`Au plus ${MP_MAX} prêts.`);
  const x = { id: nid(db, 'mp'), ...champs, par: uid || '', le }; db.materielPrete.push(x); return okr({ id: x.id });
}
// rendu (date) ou, sans date, de nouveau en cours
function mpRendre(db, id, date, uid, maintenant) {
  const x = mpDe(db, id); if (!x) return fail('Prêt introuvable.'); const le = maintenant || new Date().toISOString();
  if (!date) { const a = x.contenantId ? mpEnCours(db, x.contenantId) : null; if (a && a.id !== id) return fail(`« ${contName(db, x.contenantId)} » a déjà un prêt en cours : notez d’abord son retour.`); delete x.renduLe; delete x.renduPar; x.maj = le; return okr({ id }); }
  if (!isoValide(date)) return fail('Date invalide.', { champ: 'renduLe' }); if (date < x.date) return fail('Le retour est avant le départ.', { champ: 'renduLe' });
  x.renduLe = date; if (uid) x.renduPar = uid; x.maj = le; return okr({ id });
}
function mpDelete(db, id) { if (!mpDe(db, id)) return fail('Prêt introuvable.'); db.materielPrete = db.materielPrete.filter((x) => !x || x.id !== id); return okr(); }
// liste : ce qui est dehors d'abord, le retour le plus proche en tête, puis ce qui est rendu
function mpListe(db, jour) {
  const L = mpTous(db).map((x) => ({ id: x.id, x, etat: mpEtat(x, jour), nom: mpNom(db, x), tiers: mpTiers(db, x) })); const cle = (r) => r.x.retourPrevu || '9999';
  return { ouverts: L.filter((r) => !r.x.renduLe).sort((a, b) => cle(a).localeCompare(cle(b)) || a.nom.localeCompare(b.nom, 'fr')), rendus: L.filter((r) => r.x.renduLe).sort((a, b) => b.x.renduLe.localeCompare(a.x.renduLe)) };
}
// « Ma journée » : retours dont la date est arrivée
function journeeRetours(db, jour) {
  return mpListe(db, jour).ouverts.filter((r) => r.etat === 'retard' || r.etat === 'jour').map((r) => ({ cle: `rt:${r.id}`, sorte: 'retour', pretId: r.id, ...(r.x.contenantId ? { contId: r.x.contenantId } : {}), date: r.x.retourPrevu, sens: r.x.sens, tone: r.etat === 'retard' ? 'warn' : 'info', tri: r.x.retourPrevu })).sort(journeeTri);
}
