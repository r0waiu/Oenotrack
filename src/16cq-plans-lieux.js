/* ============ PLANS DES LIEUX (0.162.0-alpha.1) — Paramètres › Lieux ============
   Demandes de l'exploitation du 22/12/2026 : « proposer d'importer un plan et le personnaliser », « le plan de cuverie reste indépendant (l'espace
   y est occupé autrement, à cause des cuves et des fûts) », « des zones du même nom peuvent être séparées sur la carte (des bureaux) ». Choix
   validés : plan importé (photo, scan, PDF) servant de fond, lieux dessinés dessus, pièces proposées par l'IA à cocher ; autant de plans par
   site qu'on veut (par niveau, par bâtiment…).
   Données : db.plansLieux = [{ id, siteId, nom, ratio (largeur ÷ hauteur), docId? (image du fond, db.docs cible { type: 'planLieux', id }),
   formes: [{ id, cle, x, y, w, h (parts de 0 à 1 du plan), couleur? }], par, le, maj }]. `cle` désigne un lieu : 'nett:<zone de nettoyage>',
   'zone:<site>:<zone du plan de cave>', 'emp:<emplacement>', 'local:<local>' ; plusieurs formes peuvent porter la même (parties séparées d'un
   même lieu). Une forme ne change jamais le plan de cuverie, et le plan de cuverie ne change jamais une forme. */
const PLANS_LIEUX_MAX = 60; const PLAN_FORMES_MAX = 300; const PLAN_FORME_MIN = 0.015; const PLAN_RATIO_DEFAUT = 1.5;
const PLAN_LIEUX_COULEURS = ['#8454B3', '#B3372F', '#C07A2C', '#5F7A8A', '#3E8E4E', '#A88B2D', '#6E8B3D', '#2F6FB3', '#1E9AA0', '#7A5A3A', '#77808A', '#C2589B'];
const PLAN_LIEUX_TYPES = { nett: 'Zone de nettoyage', local: 'Pièce', element: 'Élément à nettoyer', zone: 'Cuves et fûts', emp: 'Flacons', site: 'Site entier' }; // 0.164.0-alpha.1 : d'après l'usage
const planLieuTypeNom = (db, x) => PLAN_LIEUX_TYPES[x && x.type === 'local' && lieuGenre(locauxDe(db).find((l) => l && `local:${l.id}` === x.cle)) === 'element' ? 'element' : x && x.type] || '';
const plansLieux = (db, siteId) => (Array.isArray(db && db.plansLieux) ? db.plansLieux : []).filter((p) => p && p.id && (!siteId || p.siteId === siteId));
const planLieuxDe = (db, id) => plansLieux(db).find((p) => p.id === id) || null;
// lieux qu'on peut dessiner sur les plans d'un site : zones de nettoyage, locaux du site (ou sans site), zones du plan de cave, emplacements
function lieuxDessinables(db, siteId) {
  const Z = hygListeItems(db, 'hygZones').filter((z) => !z.masque && z.id !== 'autre').map((z) => ({ cle: `nett:${z.id}`, type: 'nett', nom: z.label, zone: z.id }));
  const L = locauxDe(db).filter((l) => l && !l.masque && !l.elementDe && !(l.place && hygPlace(db, l.place)) && (!elemSites(db, l).length || elemSites(db, l).includes(siteId))).map((l) => ({ cle: `local:${l.id}`, type: 'local', nom: l.label, zone: hygLocalLieu(db, l) }));
  const P = hygPlaces(db).filter((p) => p.type !== 'site' && p.siteId === siteId).map((p) => ({ cle: p.cle, type: p.type, nom: p.nom, zone: hygPlaceLieu(db, p.cle) }));
  return [...Z, ...P, ...L];
}
// lieu d'une forme, même masqué ou d'un autre site ; null = supprimé depuis
function lieuDeCle(db, cle) {
  const [t, ...r] = String(cle || '').split(':'); const id = r.join(':');
  if (t === 'nett') { const z = hygListeItems(db, 'hygZones').find((x) => x.id === id && !hygListeSupprime(x)); return z ? { cle, type: t, nom: z.label, zone: id } : null; }
  if (t === 'local') { const l = locauxDe(db).find((x) => x && x.id === id); return l ? { cle, type: t, nom: l.label, zone: hygLocalLieu(db, l) } : null; }
  if (t === 'emp') { const e = (db.emplacements || []).find((x) => x && x.id === id); return e ? { cle, type: t, nom: emplacementChemin(db, id), zone: hygPlaceLieu(db, cle) } : null; }
  if (t === 'zone') { const s = (db.sites || []).find((x) => x && x.id === r[0]); const z = s && (s.zones || []).find((x) => x && x.id === r[1]); return z ? { cle, type: t, nom: z.label || '—', zone: hygPlaceLieu(db, cle) } : null; }
  return null;
}
// couleur d'une forme : la sienne, sinon celle de sa zone de nettoyage (même couleur pour toutes les parties d'un même lieu)
function planFormeCouleur(db, f) {
  if (f && /^#[0-9a-f]{6}$/i.test(f.couleur || '')) return f.couleur;
  const l = lieuDeCle(db, f && f.cle); const Z = hygListeItems(db, 'hygZones').map((z) => z.id); const i = l && l.zone ? Z.indexOf(l.zone) : -1;
  return i >= 0 ? PLAN_LIEUX_COULEURS[i % PLAN_LIEUX_COULEURS.length] : '#9AA39B';
}
function planLieuxTouche(p, uid, maintenant) { p.maj = maintenant || new Date().toISOString(); if (uid) p.par = uid; }
function planLieuxSave(db, s, id, uid, maintenant) {
  const nom = String((s && s.nom) || '').trim().slice(0, 60); if (!nom) return fail('Donnez un nom au plan (rez-de-chaussée, cave, bâtiment B…).', { champ: 'nom' });
  const p0 = id ? planLieuxDe(db, id) : null; if (id && !p0) return fail('Plan introuvable.');
  const siteId = p0 ? p0.siteId : s.siteId; if (!(db.sites || []).some((x) => x && x.id === siteId)) return fail('Site introuvable.', { champ: 'siteId' });
  if (plansLieux(db, siteId).some((x) => x.id !== id && norm(x.nom).trim() === norm(nom).trim())) return fail(`Ce site a déjà un plan « ${nom} ».`, { champ: 'nom' });
  if (!Array.isArray(db.plansLieux)) db.plansLieux = []; if (!p0 && db.plansLieux.length >= PLANS_LIEUX_MAX) return fail(`Au plus ${PLANS_LIEUX_MAX} plans.`);
  let p = p0; if (!p) { p = { id: nid(db, 'pl'), siteId, nom, ratio: PLAN_RATIO_DEFAUT, formes: [], le: maintenant || new Date().toISOString() }; db.plansLieux.push(p); }
  p.nom = nom; if (s.ratio !== undefined) p.ratio = Math.min(5, Math.max(0.2, num(s.ratio) || PLAN_RATIO_DEFAUT));
  if (s.docId !== undefined) { if (s.docId) p.docId = s.docId; else delete p.docId; }
  planLieuxTouche(p, uid, maintenant); return okr({ id: p.id });
}
// plan supprimé : les lieux restent, l'image du fond part avec lui (docs = fichiers à effacer de l'appareil)
function planLieuxDelete(db, id) {
  const p = planLieuxDe(db, id); if (!p) return fail('Plan introuvable.');
  const docs = (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'planLieux' && d.cible.id === id).map((d) => d.id);
  db.plansLieux = db.plansLieux.filter((x) => x !== p); if (docs.length) db.docs = db.docs.filter((d) => !d || !docs.includes(d.id)); return okr({ docs });
}
// rectangle ramené dans le plan
function planCadre(r) {
  const b = (v, min, max) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)); const a = (v) => Math.round(v * 10000) / 10000;
  const w = b(Number(r && r.w), PLAN_FORME_MIN, 1); const h = b(Number(r && r.h), PLAN_FORME_MIN, 1);
  return { x: a(b(Number(r && r.x), 0, 1 - w)), y: a(b(Number(r && r.y), 0, 1 - h)), w: a(w), h: a(h) };
}
function planFormeSave(db, planId, f, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); if (!Array.isArray(p.formes)) p.formes = [];
  const old = f && f.id ? p.formes.find((x) => x && x.id === f.id) : null; if (f && f.id && !old) return fail('Ce dessin n’existe plus sur le plan.');
  const cle = f.cle !== undefined ? f.cle : old && old.cle; if (!old || f.cle !== undefined) { if (!cle) return fail('Choisissez le lieu dessiné.', { champ: 'cle' }); if (!lieuDeCle(db, cle)) return fail('Lieu introuvable.', { champ: 'cle' }); }
  if (!old && p.formes.length >= PLAN_FORMES_MAX) return fail(`Au plus ${PLAN_FORMES_MAX} dessins par plan.`);
  const n = { ...(old || { id: nid(db, 'fl') }), cle, ...planCadre({ ...(old || {}), ...f }) };
  if (f.couleur !== undefined) { if (/^#[0-9a-f]{6}$/i.test(f.couleur || '')) n.couleur = f.couleur; else delete n.couleur; }
  p.formes = old ? p.formes.map((x) => (x === old ? n : x)) : [...p.formes, n]; planLieuxTouche(p, uid, maintenant); return okr({ id: n.id });
}
function planFormeDelete(db, planId, id, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p || !(p.formes || []).some((x) => x && x.id === id)) return fail('Ce dessin n’existe plus sur le plan.');
  p.formes = p.formes.filter((x) => !x || x.id !== id); planLieuxTouche(p, uid, maintenant); return okr();
}
// nombre de dessins d'un lieu, tous plans confondus
const lieuNbDessins = (db, cle) => sum(plansLieux(db), (p) => (p.formes || []).filter((f) => f && f.cle === cle).length);
// ---------- pièces proposées par l'IA d'après le plan (usage planLieux, niveau 1 : l'image du plan et les noms des zones de nettoyage) ----------
const IA_PLAN_LIEUX_SCHEMA = { type: 'object', required: ['pieces'], properties: {
  pieces: { type: 'array', maxItems: 60, items: { type: 'object', required: ['nom', 'x', 'y', 'w', 'h'], properties: { nom: { type: 'string', maxLength: 80 }, zone: { type: 'string', nullable: true, maxLength: 40 }, x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } } } },
  remarques: { type: 'array', nullable: true, maxItems: 6, items: { type: 'string', maxLength: 300 } },
} };
function iaPlanLieuxPrompt(db) {
  const Z = hygListeItems(db, 'hygZones').filter((z) => !z.masque && z.id !== 'autre');
  const system = 'Tu lis le plan d’un bâtiment d’exploitation viticole (photo, scan ou dessin) et tu relèves ses pièces et ses espaces : bureaux, sanitaires, réfectoire, cuverie, cave, quai, stockage… Tu ne relèves que ce qui est visible ou écrit sur le plan ; tu n’inventes aucune pièce. Un même nom peut revenir plusieurs fois : des bureaux séparés donnent une entrée chacun, avec le même nom.';
  const texte = [
    `Zones de nettoyage de l’exploitation (identifiant = nom) : ${Z.map((z) => `${z.id} = ${z.label}`).join(' ; ')}`,
    'Pour chaque pièce : nom (celui écrit sur le plan, sinon un nom simple en français), zone (identifiant de la zone de nettoyage qui lui correspond, null si aucune), et son rectangle en pourcentage de l’image entière : x et y = coin en haut à gauche (0 à 100), w et h = largeur et hauteur (0 à 100).',
    'Réponds par : {"pieces": [{"nom", "zone", "x", "y", "w", "h"}], "remarques": [textes courts]}',
  ].join('\n\n');
  return { system, texte, schema: IA_PLAN_LIEUX_SCHEMA, nom: 'pieces_du_plan' };
}
// réponse → pièces proposées : lieu déjà connu du même nom repris (jamais doublé), rectangle ramené dans le plan
function iaPlanLieuxLire(db, siteId, v) {
  const D = lieuxDessinables(db, siteId); const out = [];
  ((v && v.pieces) || []).forEach((x) => {
    const nom = String((x && x.nom) || '').trim().slice(0, 80); if (!nom) return; const n = ['x', 'y', 'w', 'h'].map((k) => Number(x[k]));
    if (n.some((k) => !Number.isFinite(k)) || n[2] <= 0 || n[3] <= 0) return;
    const l = D.find((y) => norm(y.nom).trim() === norm(nom).trim()); const zone = hygLieuConnu(x.zone) ? x.zone : '';
    out.push({ i: out.length, nom: l ? l.nom : nom, zone: l ? l.zone : zone, cle: l ? l.cle : '', ...planCadre({ x: n[0] / 100, y: n[1] / 100, w: n[2] / 100, h: n[3] / 100 }) });
  });
  return { pieces: out, remarques: ((v && v.remarques) || []).map((x) => String(x || '').trim()).filter(Boolean) };
}
// pièces cochées : locaux créés une seule fois par nom (plusieurs dessins pour des parties séparées), tout ou rien
function planLieuxAppliquer(db, planId, pieces, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); if (!(pieces || []).length) return fail('Cochez au moins une pièce.');
  const av = { locaux: JSON.stringify((db.lists || {}).locaux || null), formes: p.formes }; const cles = {}; let crees = 0;
  const annule = (r) => { if (db.lists) { const L = JSON.parse(av.locaux); if (L) db.lists.locaux = L; else delete db.lists.locaux; } p.formes = av.formes; return r; };
  for (const x of pieces) {
    const k = norm(x.nom).trim(); let cle = x.cle || cles[k] || '';
    if (!cle) {
      const l = locauxDe(db).find((y) => y && norm(y.label).trim() === k); if (l) cle = `local:${l.id}`;
      else { const r = elemSave(db, { label: x.nom, genre: 'piece', lieux: [`site:${p.siteId}`], ...(x.zone ? { zones: [x.zone] } : {}) }); if (!r.ok) return annule(r); cle = `local:${r.id}`; crees += 1; }
    }
    cles[k] = cle; const r2 = planFormeSave(db, planId, { cle, x: x.x, y: x.y, w: x.w, h: x.h }, uid, maintenant); if (!r2.ok) return annule(r2);
  }
  return okr({ n: pieces.length, crees });
}
