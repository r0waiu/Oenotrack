/* ============ DÉGUSTATION : DROITS DU PROFIL, RÔLES PAR SÉANCE, CODES DE SÉANCE, SÉANCE GUIDÉE (0.119.0-alpha.1 — refonte, lot 1) ============
   Choix validés par l'exploitation (15/12/2026) : droits « selon le métier », mode expert donné par le profil (chacun peut passer en simplifié),
   « mode séance » sans identifiants (chacun choisit son nom), « code de séance » à six chiffres pour un invité sans compte (sur l'appareil
   de l'animateur), séance guidée « un vin à la fois, pas à pas ».
   Profil : p.degustation = { animer, resultats, decider, expert } (absent = valeurs d'origine selon le métier, profil de l'exploitation :
   selon son niveau sur le module). Séance : d.animateurId (compte de l'animateur ; absent = séance d'avant, animable par tout profil qui en a
   le droit), d.roles = { [id du dégustateur]: { uid?, invite?, codeH?, codeLe? } } — gardés au niveau de la séance pour qu'une version
   antérieure qui la corrige ne les perde pas (elle réécrit les dégustateurs, garde les champs inconnus de la séance).
   Tout cela organise le travail ; ce n'est pas une protection contre une personne laissée seule devant le poste. */
const DG_DROITS = [
  ['animer', 'Créer et animer une séance', 'Créer une dégustation, inviter les dégustateurs, saisir pour un invité, clôturer.'],
  ['resultats', 'Voir les résultats de toutes les séances', 'Sans ce droit : seulement sa propre fiche, puis les résultats des séances où l’on a dégusté, une fois clôturées.'],
  ['decider', 'Décider d’un assemblage', 'Retenir l’essai d’assemblage choisi par le jury (décision tracée).'],
  ['expert', 'Mode expert', 'Fiche complète et statistiques détaillées ; sans ce droit, la séance guidée, un vin à la fois.'],
];
const DG_DROITS_IDS = DG_DROITS.map((x) => x[0]);
// valeurs d'origine selon le métier
const DG_DROITS_ORIGINE = { pf_admin: DG_DROITS_IDS, pf_chef: DG_DROITS_IDS, pf_labo: ['animer', 'resultats', 'expert'], pf_operateur: [], pf_consult: ['resultats'] };
const dgDroitsObjet = (L) => Object.fromEntries(DG_DROITS_IDS.map((k) => [k, L.includes(k)]));
// droits de dégustation d'un profil
function profilDgDroits(p) {
  if (!p) return dgDroitsObjet([]);
  if (p.speciaux && p.speciaux.utilisateurs) return dgDroitsObjet(DG_DROITS_IDS);
  if (p.degustation && typeof p.degustation === 'object') return Object.fromEntries(DG_DROITS_IDS.map((k) => [k, !!p.degustation[k]]));
  if (DG_DROITS_ORIGINE[p.id]) return dgDroitsObjet(DG_DROITS_ORIGINE[p.id]);
  const n = profilNiveau(p, 'degustation'); return dgDroitsObjet(n === 'ecriture' ? ['animer', 'resultats', 'expert'] : n === 'lecture' ? ['resultats'] : []);
}
const profilDgDroitsNorm = (x) => (x && typeof x === 'object' ? Object.fromEntries(DG_DROITS_IDS.map((k) => [k, !!x[k]])) : null);
// droit de dégustation d'un compte (sans identifiants : tout est permis ; animer demande l'écriture sur le module)
function dgDroit(db, uid, droit) {
  if (!securiteActive(db)) return true;
  const u = utilisateurDe(db, uid); if (!u || u.actif === false || (u.audit && u.audit.auditId)) return false;
  const n = niveauModule(db, uid, 'degustation'); if (n === 'aucun') return false; if ((droit === 'animer' || droit === 'decider') && n !== 'ecriture') return false; // 0.120.0-alpha.1 : décider écrit aussi les assemblages fictifs
  if (estAdmin(db, uid)) return true;
  return !!profilDgDroits(profilDe(db, u))[droit];
}
// mode expert : préférence de l'appareil ('simple' | 'expert' | absent) bornée par le droit
const dgModeExpert = (db, uid, pref) => (pref === 'simple' ? false : dgDroit(db, uid, 'expert'));
/* ---------- rôles dans une séance ---------- */
const degRoles = (d) => (d && d.roles && typeof d.roles === 'object' && !Array.isArray(d.roles) ? d.roles : {});
const degRoleDe = (d, dgId) => degRoles(d)[dgId] || {};
// dégustateur de la séance qui correspond à un compte (lié au compte, sinon à son opérateur)
function degDegustateurDe(db, d, uid) {
  if (!d || !uid) return null; const G = d.degustateurs || []; const u = utilisateurDe(db, uid);
  return G.find((g) => degRoleDe(d, g.id).uid === uid) || (u && u.operateurId ? G.find((g) => g.operateurId && g.operateurId === u.operateurId && !degRoleDe(d, g.id).uid) : null) || null;
}
function degAnimateur(db, d, uid) {
  if (!securiteActive(db)) return true; if (!d) return false;
  if (estAdmin(db, uid)) return true; if (!dgDroit(db, uid, 'animer')) return false;
  return !d.animateurId || d.animateurId === uid;
}
/* ce que voit et fait un compte dans une séance :
   animateur → tout ; dégustateur → sa fiche, puis les résultats une fois la séance clôturée ; droit « résultats » → résultats des séances clôturées */
function degAcces(db, d, uid) {
  const sans = !securiteActive(db); const anim = degAnimateur(db, d, uid); const g = sans ? null : degDegustateurDe(db, d, uid); const close = !!d && d.statut === 'cloturee';
  const resultats = anim || (close && (!!g || dgDroit(db, uid, 'resultats')));
  return { animateur: anim, degustateurId: g ? g.id : '', resultats, visible: anim || !!g || (close && dgDroit(db, uid, 'resultats')), sansIdentifiants: sans };
}
// fiche d'un dégustateur saisissable par ce compte
const degPeutSaisir = (db, d, uid, dgId) => { if (!d || d.statut === 'cloturee' || isLocked(db, d.date)) return false; const a = degAcces(db, d, uid); return a.animateur || (!!a.degustateurId && a.degustateurId === dgId); };
// séances visibles par un compte
const degVisibles = (db, uid) => ((db && db.degustations) || []).filter((d) => d && degAcces(db, d, uid).visible);
// comptes qui peuvent animer (choix de l'animateur)
const degAnimateursPossibles = (db) => ((db && db.utilisateurs) || []).filter((u) => u && u.actif !== false && !(u.audit && u.audit.auditId) && dgDroit(db, u.id, 'animer'));
// comptes proposés comme dégustateurs (actifs, ni auditeurs, avec accès au module)
const degComptesDegustateurs = (db) => ((db && db.utilisateurs) || []).filter((u) => u && u.actif !== false && !(u.audit && u.audit.auditId) && niveauModule(db, u.id, 'degustation') !== 'aucun');
/* ---------- code de séance d'un invité sans compte ---------- */
const DG_CODE_CHIFFRES = 6;
const degCodeEmpreinte = (d, code) => hash36(`oenotrack-dg-code|${d.id}|${String(code || '').replace(/\D/g, '')}`);
function degInviteCode(db, degId, dgId) {
  const d = degDe(db, degId); if (!d) return fail('Dégustation introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.');
  const g = (d.degustateurs || []).find((x) => x.id === dgId); if (!g) return fail('Dégustateur introuvable.'); if (degRoleDe(d, dgId).uid) return fail('Ce dégustateur a son compte : il se connecte lui-même.');
  const pris = new Set((d.degustateurs || []).filter((x) => x.id !== dgId).map((x) => degRoleDe(d, x.id).codeH).filter(Boolean)); let code = ''; let n = 0;
  do { const o = alea(4); code = String((o[0] * 16777216 + o[1] * 65536 + o[2] * 256 + o[3]) % 1000000).padStart(DG_CODE_CHIFFRES, '0'); n += 1; } while (pris.has(degCodeEmpreinte(d, code)) && n < 50);
  d.roles = { ...degRoles(d), [dgId]: { ...degRoleDe(d, dgId), invite: true, codeH: degCodeEmpreinte(d, code), codeLe: new Date().toISOString() } }; d.maj = new Date().toISOString();
  return okr({ code });
}
function degInviteCodeRetirer(db, degId, dgId) {
  const d = degDe(db, degId); if (!d) return fail('Dégustation introuvable.'); const r = { ...degRoleDe(d, dgId) }; delete r.codeH; delete r.codeLe;
  d.roles = { ...degRoles(d), [dgId]: r }; d.maj = new Date().toISOString(); return okr();
}
// dégustateur désigné par un code saisi (séance ouverte seulement)
function degInviteParCode(d, code) {
  if (!d || d.statut === 'cloturee') return null; const c = String(code || '').replace(/\D/g, ''); if (c.length !== DG_CODE_CHIFFRES) return null;
  const h = degCodeEmpreinte(d, c); return (d.degustateurs || []).find((g) => degRoleDe(d, g.id).codeH === h) || null;
}
const degCodeActif = (d, dgId) => !!degRoleDe(d, dgId).codeH;
/* rôles d'une dégustation enregistrée : comptes liés, invités, codes gardés pour les dégustateurs gardés ; refus { msg, champ } */
function degRolesConstruire(db, old, D0, deg) {
  const roles = {}; const comptes = new Set();
  for (let i = 0; i < deg.length; i += 1) {
    const x = D0[i] || {}; const avant = old ? degRoleDe(old, deg[i].id) : {}; const r = {};
    const uid = x.uid !== undefined ? x.uid : avant.uid;
    if (uid) { const u = utilisateurDe(db, uid); if (!u || u.actif === false || (u.audit && u.audit.auditId)) return { msg: `Dégustateur ${i + 1} : compte introuvable ou désactivé.`, champ: `degustateurs.${i}.uid` }; if (comptes.has(uid)) return { msg: `Dégustateur ${i + 1} : ce compte figure deux fois.`, champ: `degustateurs.${i}.uid` }; comptes.add(uid); r.uid = uid; }
    if (!r.uid && (x.invite !== undefined ? x.invite : avant.invite)) r.invite = true;
    if (!r.uid && avant.codeH) { r.codeH = avant.codeH; if (avant.codeLe) r.codeLe = avant.codeLe; r.invite = true; }
    if (Object.keys(r).length) roles[deg[i].id] = r;
  }
  return { roles };
}
// animateur d'une dégustation enregistrée (refus { msg, champ })
function degAnimateurChoisi(db, s, old, uid) {
  const a = s.animateurId !== undefined ? String(s.animateurId || '') : old ? old.animateurId || '' : (securiteActive(db) ? uid || '' : '');
  if (!a) return { animateurId: '' };
  const u = utilisateurDe(db, a); if (!u || u.actif === false) return { msg: 'Animateur introuvable ou désactivé.', champ: 'animateurId' };
  if (securiteActive(db) && !dgDroit(db, a, 'animer')) return { msg: `Le profil de « ${u.nom || u.identifiant} » ne permet pas d’animer une séance.`, champ: 'animateurId' };
  return { animateurId: a };
}
/* ---------- contrôle des droits (gardeDroits) : création et suppression par qui peut animer ; un dégustateur ne change que sa fiche ---------- */
function degGardeRefus(avant, apres, uid, peutSupprimer) {
  const d = diffParId(avant.degustations, apres.degustations); const J = JSON.stringify;
  for (const x of d.cree) if (!dgDroit(avant, uid, 'animer')) return 'ce profil ne permet pas de créer une séance de dégustation';
  for (const x of d.suppr) { if (!degAnimateur(avant, x, uid)) return 'seul l’animateur de la séance peut la supprimer'; if (!peutSupprimer) return 'ce profil ne permet pas de supprimer (dégustations)'; }
  for (const { avant: a, apres: b } of d.modif) {
    // 0.120.0-alpha.1 : décision d'un choix d'assemblage — seulement avec le droit « Décider d'un assemblage » ; rien d'autre ne change alors
    const decA = J(((a.choix || {}).decision) || null); const decB = J(((b.choix || {}).decision) || null);
    if (decA !== decB) { if (!dgDroit(avant, uid, 'decider')) return 'ce profil ne permet pas de décider d’un assemblage';
      const sansDec = (x) => ({ ...sansCles(x, ['maj']), choix: x.choix ? sansCles(x.choix, ['decision']) : null }); if (J(sansDec(a)) === J(sansDec(b))) continue; }
    if (degAnimateur(avant, a, uid)) continue;
    const g = degDegustateurDe(avant, a, uid); if (!g || niveauModule(avant, uid, 'degustation') === 'aucun') return 'seuls l’animateur et les dégustateurs de la séance peuvent y saisir';
    if (a.statut === 'cloturee') return 'la séance est clôturée';
    const autres = (L) => (Array.isArray(L) ? L : []).filter((v) => v && v.degustateurId !== g.id);
    const base = (x) => { const c = sansCles(x, ['evaluations', 'maj', 'essai', 'classement', 'choix']); return c; };
    if (J(base(a)) !== J(base(b))) return 'un dégustateur ne modifie que sa propre fiche';
    if (J(autres(a.evaluations)) !== J(autres(b.evaluations))) return 'un dégustateur ne modifie que sa propre fiche';
    if (J(sansCles(a.essai || {}, ['reponses'])) !== J(sansCles(b.essai || {}, ['reponses'])) || J(autres((a.essai || {}).reponses)) !== J(autres((b.essai || {}).reponses))) return 'un dégustateur ne modifie que sa propre réponse';
    if (J(sansCles(a.classement || {}, ['rangs'])) !== J(sansCles(b.classement || {}, ['rangs'])) || J(autres((a.classement || {}).rangs)) !== J(autres((b.classement || {}).rangs))) return 'un dégustateur ne modifie que son propre classement';
    if (J(sansCles(a.choix || {}, ['rangs'])) !== J(sansCles(b.choix || {}, ['rangs'])) || J(autres((a.choix || {}).rangs)) !== J(autres((b.choix || {}).rangs))) return 'un dégustateur ne modifie que son propre classement';
  }
  return '';
}
/* ---------- séance guidée : un vin à la fois, pas à pas ---------- */
const DG_GUIDEE_ETAPES = [['oeil', 'L’œil', '👁'], ['nez', 'Le nez', '🌿'], ['bouche', 'La bouche', '🥂'], ['avis', 'Mon avis', '★'], ['recap', 'Récapitulatif', '✓']];
// critères à échelle gardés dans la séance guidée (quelques choix par étape) ; les autres restent dans la fiche complète
const DG_GUIDEE_CRITERES = ['teinte', 'couleur', 'intensiteCouleur', 'limpidite', 'effervescence', 'bulle', 'intensiteNez', 'pureteNez', 'acidite', 'sucre', 'tanins', 'amertume', 'corps', 'persistance', 'sucreMout', 'aciditeMout'];
/* étapes d'un échantillon : une par rubrique de la fiche au niveau choisi (0.122.0-alpha.1 : simplifiée par défaut ; critères de
   l'exploitation compris), la rubrique « Note » devient « Mon avis » et y reçoit les altérations de la fiche d'origine ; puis le récapitulatif */
function degGuideeEtapes(db, d, ech, niveau) {
  const R0 = degCriteres(db, d, ech, { niveau: niveau === 'expert' ? 'expert' : 'simple' }); const out = []; let defautsAvis = false;
  const sp = (r, t) => r.criteres.some((c) => c.type === t || c.ftType === t);
  R0.forEach((r) => { const def = ftDef(db, d);
    if (def.origine && r.id === 'defauts') { defautsAvis = true; return; }
    const avis = r.id === 'note';
    out.push({ id: avis ? 'avis' : r.id, label: avis ? 'Mon avis' : r.label, icone: r.icone, aide: r.aide, criteres: r.criteres.filter((c) => !['aromes', 'defauts', 'note', 'decision'].includes(c.type) && c.ftType !== 'commentaire'),
      aromes: sp(r, 'aromes'), defauts: sp(r, 'defauts'), note: sp(r, 'note'), decision: sp(r, 'decision'), commentaire: sp(r, 'commentaire') }); });
  if (defautsAvis) { const a = out.find((e) => e.id === 'avis'); if (a) a.defauts = true; else out.push({ id: 'defauts', label: 'Altérations', icone: '⚠', aide: '', criteres: [], defauts: true }); }
  if (degQuestions(d)) out.push({ id: 'questions', label: 'Questions de la séance', icone: '★', aide: '', criteres: [], questions: true }); // 0.180.0-alpha.1
  return [...out.filter((e) => e.questions || e.criteres.length || e.aromes || e.defauts || e.note || e.decision || e.commentaire), { id: 'recap', label: 'Récapitulatif', icone: '✓', aide: '', criteres: [] }];
}
// texte d'une valeur de critère (récapitulatif, fiches imprimées)
function dgValeurTexte(c, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (c.niveaux) return Number.isInteger(v) ? c.niveaux[v] || '' : '';
  if (c.type === 'nombre') return hasNum(v) ? `${fmt(num(v), c.decimales == null ? 1 : c.decimales)}${c.unite ? ` ${c.unite}` : ''}` : '';
  if (c.type === 'ouinon') return v === true ? 'Oui' : v === false ? 'Non' : '';
  if (c.type === 'choix') return (Array.isArray(v) ? v : [v]).map((k) => c.options[k]).filter(Boolean).join(', ');
  return String(v).trim();
}
// récapitulatif d'une fiche guidée : [{ etape, label, valeur }] (rien de vide)
function degGuideeResume(db, d, ech, f, niveau) {
  const out = []; const v = (f && f.valeurs) || {}; const B = degBareme(d, db);
  degGuideeEtapes(db, d, ech, niveau).forEach((e) => {
    e.criteres.forEach((c) => { const t = dgValeurTexte(c, v[c.id]); if (t) out.push({ etape: e.id, label: c.label, valeur: t }); });
    if (e.aromes && (f.aromes || []).length) out.push({ etape: e.id, label: 'Arômes', valeur: f.aromes.map((x) => x.split(':').slice(1).join(':')).join(', ') });
    if (e.defauts && (f.defauts || []).length) out.push({ etape: e.id, label: 'Altérations', valeur: f.defauts.map((x) => x.split(':').slice(1).join(':')).join(', ') });
    if (e.note && hasNum(f.note)) out.push({ etape: e.id, label: 'Note', valeur: `${fmt(num(f.note), num(f.note) % 1 ? 1 : 0)} / ${B.total}` });
    if (e.decision && f.decision) out.push({ etape: e.id, label: 'Avis', valeur: (DG_DECISIONS.find((x) => x[0] === f.decision) || [])[1] || '' });
    if (e.commentaire && String(f.commentaire || '').trim()) out.push({ etape: e.id, label: 'Commentaire', valeur: String(f.commentaire).trim() });
    if (e.questions) { if (f.preference) out.push({ etape: e.id, label: 'Appréciation', valeur: DG_HEDONIQUE[f.preference - 1] || '' }); Object.keys(f.jar || {}).forEach((k) => { if (DG_JAR_NIVEAUX[f.jar[k]]) out.push({ etape: e.id, label: dgJarLabel(k), valeur: DG_JAR_NIVEAUX[f.jar[k]] }); }); }
  });
  return out;
}
// prochain échantillon à déguster par un dégustateur (premier sans fiche, sinon null)
const degProchainPour = (d, dgId) => ((d && d.echantillons) || []).find((e) => !(d.evaluations || []).some((v) => v.echantillonId === e.id && v.degustateurId === dgId)) || null;
/* ---------- nuancier des couleurs du vin (0.119.0-alpha.1, demande de l'exploitation : « un curseur de couleur avec les bonnes couleurs ») ----------
   teintes indicatives, une par niveau de l'échelle (couleur d'un blanc, d'un rosé, d'un rouge ; intensité de la couleur selon la couleur du vin) ;
   simple aide visuelle : la fiche garde le niveau choisi, jamais la teinte */
const DG_TEINTES = {
  couleur_blanc: ['#EFEA9C', '#E6C552', '#C98B2C', '#8A5524'], couleur_rose: ['#E584A6', '#F3A487', '#E58B52'], couleur_rouge: ['#5A1F4F', '#9B1B30', '#741C2B', '#A1502F', '#6B3A23'],
  // 0.120.0-alpha.1 : teintes de chaque famille, toutes à intensité moyenne (l'intensité a son propre nuancier)
  teinte_blanc: ['#E3E8A6', '#EEE47E', '#E9D27A', '#DFB64E', '#C98B32', '#8A5A2A'],
  teinte_rose: ['#E7CEC8', '#F2B6C3', '#E0708B', '#F09C88', '#D9946C', '#E5864C'],
  teinte_rouge: ['#4E1F52', '#71194A', '#A21E37', '#7C1D2E', '#A4553A', '#6E3E28'],
};
// teinte de référence d'une famille quand aucune couleur n'est encore choisie (intensité)
const DG_TEINTE_REPERE = { blanc: '#E9D27A', rose: '#E0708B', rouge: '#A21E37' };
// mélange de deux couleurs #rrggbb (t = part de la seconde)
const dgTeinteMix = (a, b, t) => { const h = (x) => [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16)); const A = h(a); const B = h(b); return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`; };
// intensité d'une teinte : la même teinte, du pâle au profond (demande de l'exploitation : ne jamais la confondre avec la couleur)
const dgIntensites = (base, n) => Array.from({ length: n }, (_, i) => { const t = n > 1 ? 0.7 - (i * 1.0) / (n - 1) : 0; return t >= 0 ? dgTeinteMix(base, '#FFFFFF', t) : dgTeinteMix(base, '#1A0A0A', -t); });
/* teintes d'un critère pour un échantillon : couleur → la famille du vin (blanc, rosé, rouge) ; intensité → la couleur choisie dans la
   même fiche (sinon le repère de la famille), du pâle au profond ; null pour un autre critère */
// 0.122.0-alpha.1 : couleurs choisies dans la fiche type d'abord (c.couleursNiveaux), base de l'intensité d'après la couleur de la fiche (c.teintesBase)
function dgTeintes(c, ech, valeurs) {
  if (!c || !Array.isArray(c.niveaux)) return null; if (c.couleursNiveaux && c.couleursNiveaux.length === c.niveaux.length) return c.couleursNiveaux; const coul = DG_FAMILLES.includes((ech || {}).couleur) ? ech.couleur : 'blanc';
  if (c.id === 'intensiteCouleur') { const v = valeurs || {}; const T = DG_TEINTES[`teinte_${coul}`]; const A = DG_TEINTES[`couleur_${coul}`];
    const TB = c.teintesBase || T; const base = Number.isInteger(v.teinte) && TB[v.teinte] ? TB[v.teinte] : Number.isInteger(v.couleur) && A[v.couleur] ? A[v.couleur] : DG_TEINTE_REPERE[coul]; return dgIntensites(base, c.niveaux.length); }
  const T = DG_TEINTES[c.echelle]; return T && T.length === c.niveaux.length ? T : null;
}
