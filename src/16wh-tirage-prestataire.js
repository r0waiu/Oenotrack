/* ============ TIRAGE PAR UN PRESTATAIRE, LIQUEUR ET LEVAIN NON DÉTAILLÉS (0.200.0-alpha.1) ============
   - opération « tirage » SANS champ « mode », avec prestation { fournisseurId, nom, liqueurL? } : une version antérieure y voit un tirage
     « Non précisé », en rejoue les mêmes volumes (vin sorti des cuves, flacons sur lattes) et garde le champ ;
   - liqueurL (facultatif, levain compris) sert au VRTP et à la déclaration de fin de tirage ; le stock sur lattes et la DRM restent
     comptés au volume de vin tiré ; sans lui, le VRTP est dit « non calculé », jamais faux ;
   - prestataire = fournisseur au rôle « prestataire_tirage », créé sur place si besoin (prestataireTirageCreer) ;
   - proposé d'office quand la configuration a répondu « Chez vous, par un prestataire de tirage » seulement (settings.personnalisation). */
const TIRAGE_MODE_PRESTA = 'prestataire';
const tirageParPrestataire = (op) => !!(op && !op.mode && op.prestation && typeof op.prestation === 'object' && (op.prestation.fournisseurId || op.prestation.nom));
const tirageModeDe = (op) => (tirageParPrestataire(op) ? TIRAGE_MODE_PRESTA : String((op && op.mode) || ''));
const tirageModeLabel = (id) => (TIRAGE_MODES.find((m) => m.id === id) || { label: '—' }).label;
const tiragePrestaNom = (db, op) => { const p = (op && op.prestation) || {}; const f = (db.fournisseurs || []).find((x) => x && x.id === p.fournisseurId); return (f && f.nom) || p.nom || ''; };
const TIRAGE_PRESTA_PHRASE = 'liqueur et levain : fournis par {a}, non détaillés';
const tiragePrestaTexte = (db, op) => (tirageParPrestataire(op) ? TIRAGE_PRESTA_PHRASE.replace('{a}', tiragePrestaNom(db, op)) : '');
// tirage qui a créé un lot, quand il a été fait ainsi
const tiragePrestaDuLot = (db, lotId) => (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === lotId && tirageParPrestataire(o)) || null;
// mode proposé pour un nouveau tirage
const tirageModeDefaut = (db) => { const r = persoListe((((db.settings || {}).personnalisation || {}).reponses || {}).tirage); return r.includes('prestataire') && !r.includes('sur_place') ? TIRAGE_MODE_PRESTA : 'pompe'; };
// prestataire proposé : celui du chantier, sinon le seul enregistré
function tiragePrestaDefaut(db, chantierId) {
  const c = chantierId ? chantierTirage(db, chantierId) : null; if (c && c.prestataireId) return c.prestataireId;
  const P = prestatairesTirage(db); return P.length === 1 ? P[0].id : '';
}
// contrôle et forme gardée ; s = { fournisseurId, liqueurL, sources, prepUses }
function tiragePrestaSpec(db, R, s) {
  const f = (db.fournisseurs || []).find((x) => x && x.id === s.fournisseurId); if (!f) return { msg: 'Choisissez le prestataire qui a fait le tirage.', champ: 'prestataireId' };
  if ((s.sources || []).some((x) => lotEstMixtion(db, R, x.lotId))) return { msg: 'Ce vin vient d’une cuve de mixtion (liqueur et levain déjà versés) : choisissez « Mixtion en cuve ».', champ: 'sources' };
  if ((s.prepUses || []).length) return { msg: 'Liqueur ou levain préparés dans Œnotrack : choisissez « Pompe doseuse ».', champ: 'prepUses' };
  if (hasNum(s.liqueurL) && num(s.liqueurL) < 0) return { msg: 'Volume de liqueur invalide.', champ: 'prestaLiqueurL' };
  return { prestation: { fournisseurId: f.id, nom: f.nom || '', ...(num(s.liqueurL) > 0 ? { liqueurL: num(s.liqueurL) } : {}) } };
}
// prestataire ajouté depuis le tirage : fournisseur déjà enregistré sous ce nom (rôle ajouté) ou nouveau fournisseur
function prestataireTirageCreer(db, nom0) {
  const nom = String(nom0 || '').trim(); if (!nom) return fail('Indiquez le nom du prestataire.', { champ: 'prestataireNom' });
  const cle = norm(nom); const deja = (db.fournisseurs || []).find((f) => f && norm(f.nom) === cle);
  if (deja) { if (!fournisseurRoles(deja).includes('prestataire_tirage')) deja.roles = [...fournisseurRoles(deja), 'prestataire_tirage']; return okr({ id: deja.id, existant: true }); }
  const r = fournisseurSave(db, { nom, contact: '', roles: ['prestataire_tirage'] }); if (!r.ok) return r;
  return okr({ id: db.fournisseurs[db.fournisseurs.length - 1].id });
}
