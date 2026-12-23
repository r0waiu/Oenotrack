/* ============ ÉLÉMENTS À NETTOYER, PIÈCES (0.164.0-alpha.1) — Paramètres › Lieux ============
   Demande de l'exploitation du 23/12/2026 : « je n'aime pas le terme de “locaux sans site” […] ce sont du matériel, des surfaces, des zones qui
   peuvent être associés à plusieurs zones, plusieurs sites, plusieurs locaux ». Choix validés : « Éléments à nettoyer » ; un élément relié à
   autant d'endroits qu'on veut ; suivi au choix de chaque élément (une seule tâche pour l'ensemble, ou une tâche et une trace par endroit).
   Données (lists.locaux[]) : genre = 'piece' | 'element' (absent = deviné d'après le nom) ; lieux = [clés] ('site:<id>', 'zone:<site>:<zone>',
   'emp:<id>', 'local:<pièce>') ; zones = [zones de nettoyage] quand il y en a plusieurs (`zone` = la première, seule lue avant 0.164) ;
   suivi = 'separe'. Un élément suivi par endroit a un sous-élément par endroit, local ordinaire de la même liste : { id: 'le-<empreinte>',
   label: « Élément — Endroit », elementDe, lieuCle } — une version antérieure le connaît donc comme un local de plus (journal, plan, historique).
   Une ligne du plan qui cite l'élément vise ses sous-éléments (hygCibles) ; l'élément lui-même n'est plus proposé à la saisie. */
const ELEM_LIEUX_MAX = 60;
const ELEM_PIECE_RE = /\b(bureaux?|sanitaires?|vestiaires?|toilettes|refectoire|cuisine|salle|accueil|laboratoire|atelier|quai|cour|couloir|hall|magasin|local|garage|entrepot|boutique|douches?|infirmerie|escalier)\b/;
const ELEM_ELEMENT_RE = /\b(murs?|sols?|plafonds?|tremies?|goulottes?|crepines?|maies?|bennes?|caniveaux?|exterieurs?|surfaces?|poignees?|portes?|fenetres?|vitres?|grilles?|siphons?|evacuations?|tuyaux?|bacs?|paillasses?|rayonnages?|poubelles?|materiel|outils?)\b/;
// pièce (bureau, sanitaires…) ou élément (sol, murs, trémie…) : choisi, sinon deviné ; un lieu repris (site, zone, emplacement) est une pièce
function lieuGenre(l) {
  if (!l) return 'element'; if (l.genre === 'piece' || l.genre === 'element') return l.genre; if (l.place) return 'piece';
  const t = plier(String(l.label || '')); if (ELEM_ELEMENT_RE.test(t)) return 'element'; if (HYG_LOCAUX_COURANTS.some((x) => x.id === l.id)) return 'piece'; return ELEM_PIECE_RE.test(t) ? 'piece' : 'element';
}
const estSousElement = (l) => !!(l && l.elementDe);
// lieu existant d'une clé : { cle, type, nom, siteId } | null
function elemLieu(db, cle) {
  const [t, a, b] = String(cle || '').split(':'); const S = (db.sites || []).filter((s) => s && s.id);
  if (t === 'site') { const s = S.find((x) => x.id === a); return s ? { cle, type: t, nom: s.nom || a, siteId: a } : null; }
  if (t === 'zone') { const s = S.find((x) => x.id === a); const z = s && (s.zones || []).find((x) => x && x.id === b); return z ? { cle, type: t, nom: z.label || '—', siteId: a } : null; }
  if (t === 'emp') { const e = (db.emplacements || []).find((x) => x && x.id === a); return e ? { cle, type: t, nom: emplacementChemin(db, a), siteId: e.siteId || '' } : null; }
  if (t === 'local') { const l = locauxDe(db).find((x) => x && x.id === a); return l ? { cle, type: t, nom: l.label, siteId: l.siteId || '' } : null; }
  return null;
}
// clés des endroits reliés ; un site changé par une version antérieure l'emporte
function elemCles(db, l) {
  if (!l) return []; const L = Array.isArray(l.lieux) ? uniq(l.lieux.filter((x) => typeof x === 'string' && x)) : [];
  if (l.siteId && !L.some((c) => { const x = elemLieu(db, c); return x && x.siteId === l.siteId; })) return [`site:${l.siteId}`];
  return L;
}
const elemEndroits = (db, l) => elemCles(db, l).map((c) => elemLieu(db, c)).filter(Boolean);
const elemSites = (db, l) => uniq(elemEndroits(db, l).map((x) => x.siteId).filter(Boolean));
// nom d'un endroit, avec son site quand l'exploitation en a plusieurs
function elemLieuNom(db, x) { const s = x && x.type !== 'site' && (db.sites || []).length > 1 ? siteDe(db, x.siteId) : null; return x ? `${x.nom}${s ? ` (${s.nom})` : ''}` : ''; }
// zones de nettoyage d'un élément : les siennes, sinon celles de ses endroits ; un sous-élément suit son endroit puis son élément
function elemZones(db, l) {
  if (!l) return []; const Z = uniq([l.zone, ...(Array.isArray(l.zones) ? l.zones : [])].filter(hygLieuConnu)); if (Z.length) return Z;
  if (l.lieuCle) { const z = elemCleZone(db, l.lieuCle); if (z) return [z]; const p = locauxDe(db).find((x) => x && x.id === l.elementDe); return p ? elemZones(db, { zone: p.zone, zones: p.zones }) : []; }
  if (l.place) { const z = hygPlaceLieu(db, l.place); if (z) return [z]; }
  return uniq(elemCles(db, l).map((c) => elemCleZone(db, c)).filter(hygLieuConnu));
}
function elemCleZone(db, cle) { if (String(cle).startsWith('local:')) { const l = locauxDe(db).find((x) => x && `local:${x.id}` === cle); return l && hygLieuConnu(l.zone) ? l.zone : l && l.place ? hygPlaceLieu(db, l.place) : ''; } return hygPlaceLieu(db, cle); }
// endroits qu'on peut relier : sites, zones, emplacements (cave, galerie), pièces
function elemLieuxPossibles(db) {
  return [...hygPlaces(db), ...locauxDe(db).filter((l) => l && localActif(l) && !l.elementDe && !l.place && lieuGenre(l) === 'piece').map((l) => elemLieu(db, `local:${l.id}`))].map((x) => ({ ...x, texte: elemLieuNom(db, x) }));
}
// ---------- suivi par endroit ----------
const sousElements = (db, id) => locauxDe(db).filter((l) => l && l.elementDe === id);
const elemSepare = (db, l) => !!(l && l.suivi === 'separe' && sousElements(db, l.id).some(localActif));
const sousElementId = (id, cle) => `le-${hash36(`${id}|${cle}`)}`;
const sousElementNom = (db, l, x) => `${l.label} — ${elemLieuNom(db, x)}`.slice(0, 160);
const localServi = (db, id) => (db.hygiene || []).some((h) => hygVise(h, 'local', id)) || (db.hygieneAcquits || []).some((a) => a && String(a.cle || '').includes(id));
/* sous-éléments remis d'accord avec leur élément (nom, endroits) : à l'enregistrement et à l'ouverture (objets remplacés). Un sous-élément
   devenu inutile est retiré s'il n'a jamais servi, masqué sinon (l'historique le garde). Même résultat sur tous les appareils. */
function elemSuivre(db) {
  const L = db && db.lists && db.lists.locaux; if (!Array.isArray(L) || !L.some((l) => l && (l.suivi === 'separe' || l.elementDe))) return db;
  const N = []; let change = false; const parents = L.filter((l) => l && l.suivi === 'separe' && !l.elementDe);
  const voulus = new Map(); parents.forEach((p) => { const E = elemEndroits(db, p); if (E.length < 2) return; E.forEach((x) => voulus.set(sousElementId(p.id, x.cle), { p, x })); });
  L.forEach((l) => {
    if (!l || !l.elementDe) { N.push(l); return; } const v = voulus.get(l.id);
    if (v) { voulus.delete(l.id); const nom = sousElementNom(db, v.p, v.x); const m = !!v.p.masque; if (l.label !== nom || !!l.masque !== m || (l.siteId || '') !== v.x.siteId) { const n = { ...l, label: nom }; if (m) n.masque = true; else delete n.masque; if (v.x.siteId) n.siteId = v.x.siteId; else delete n.siteId; N.push(n); change = true; } else N.push(l); return; }
    if (localServi(db, l.id)) { if (l.masque) N.push(l); else { N.push({ ...l, masque: true }); change = true; } } else change = true;
  });
  voulus.forEach(({ p, x }, id) => { change = true; const n = { id, label: sousElementNom(db, p, x), elementDe: p.id, lieuCle: x.cle, genre: 'element', ...(x.siteId ? { siteId: x.siteId } : {}), ...(p.masque ? { masque: true } : {}) }; const i = N.findIndex((y) => y && y.id === p.id); let j = i + 1; while (j < N.length && N[j] && N[j].elementDe === p.id) j += 1; N.splice(j, 0, n); });
  if (change) db.lists = { ...db.lists, locaux: N }; return db;
}
// locaux proposés dans une ligne du plan : pièces et éléments, jamais les sous-éléments (la ligne vise l'élément, ou un sous-élément déjà choisi)
const locauxPourLigne = (db, garder) => locauxDe(db).filter((l) => l && l.id && ((localActif(l) && !l.elementDe) || (garder || []).includes(l.id)));
// cibles concrètes d'une liste de locaux : un élément suivi par endroit devient ses sous-éléments (jamais les deux)
function elemCibles(db, L, ids, tous) {
  const out = []; const mis = new Set(); const ajout = (x) => { if (!mis.has(x.id)) { mis.add(x.id); out.push(x); } };
  L.forEach((x) => { if (ids.length && !ids.includes(x.id)) return; if (elemSepare(db, x)) { sousElements(db, x.id).filter((y) => tous || localActif(y)).forEach(ajout); if (tous) ajout(x); } else ajout(x); }); return out;
}
// ---------- enregistrement (Paramètres › Lieux) ----------
function elemLieuxNorm(db, L, id) { const P = elemLieuxPossibles(db).map((x) => x.cle); return uniq((Array.isArray(L) ? L : []).filter((c) => c !== `local:${id}` && (P.includes(c) || elemLieu(db, c)))).slice(0, ELEM_LIEUX_MAX); }
// s : { label, genre, lieux, zones, suivi, masque } ; une clé absente est gardée
function elemSave(db, s, id) {
  const l0 = id ? locauxDe(db).find((x) => x && x.id === id) : null; if (l0 && l0.elementDe) return fail('Modifiez l’élément dont il fait partie : ses endroits le suivent.');
  if (s.genre !== undefined && !['piece', 'element'].includes(s.genre)) return fail('Précisez s’il s’agit d’une pièce ou d’un élément à nettoyer.', { champ: 'genre' });
  if (Array.isArray(s.zones) && s.zones.some((z) => !hygLieuConnu(z))) return fail('Zone de nettoyage inconnue.', { champ: 'zones' });
  const lieux = s.lieux === undefined ? undefined : elemLieuxNorm(db, s.lieux, id);
  if (s.suivi === 'separe' && (lieux !== undefined ? lieux : elemCles(db, l0)).length < 2) return fail('Pour suivre chaque endroit séparément, reliez l’élément à deux endroits au moins.', { champ: 'suivi' });
  const r = lieuLocalSave(db, { label: s.label, ...(s.masque !== undefined ? { masque: s.masque } : {}), ...(Array.isArray(s.zones) ? { zone: s.zones[0] || '' } : {}) }, id); if (!r.ok) return r;
  const l = locauxDe(db).find((x) => x && x.id === r.id); if (s.genre) l.genre = s.genre;
  if (Array.isArray(s.zones)) { const Z = uniq(s.zones); if (Z.length > 1) l.zones = Z; else delete l.zones; }
  if (lieux !== undefined) { if (lieux.length) l.lieux = lieux; else delete l.lieux; const S = uniq(lieux.map((c) => (elemLieu(db, c) || {}).siteId).filter(Boolean)); if (S.length === 1) l.siteId = S[0]; else delete l.siteId; }
  if (s.suivi !== undefined) { if (s.suivi === 'separe') l.suivi = 'separe'; else delete l.suivi; }
  if (l.suivi === 'separe' && elemCles(db, l).length < 2) delete l.suivi;
  elemSuivre(db); return okr({ id: r.id, n: sousElements(db, r.id).filter(localActif).length });
}
// plusieurs éléments reliés d'un coup : endroits ajoutés, ou mis à la place des leurs
function elemRelier(db, ids, lieux, o) {
  const N = elemLieuxNorm(db, lieux); if (!N.length) return fail('Choisissez au moins un endroit.', { champ: 'lieux' }); const I = uniq(ids || []).filter((id) => locauxDe(db).some((l) => l && l.id === id && !l.elementDe)); if (!I.length) return fail('Choisissez au moins un élément.');
  for (const id of I) { const l = locauxDe(db).find((x) => x && x.id === id); const L = o && o.remplacer ? N : uniq([...elemCles(db, l), ...N]); const r = elemSave(db, { label: l.label, lieux: L, ...(o && o.separe !== undefined ? { suivi: o.separe && L.length > 1 ? 'separe' : '' } : {}) }, id); if (!r.ok) return r; }
  return okr({ n: I.length });
}
// éléments et pièces d'une liste : { elements, pieces } sans les sous-éléments ni les lieux repris
function lieuxLocaux(db) { const L = locauxDe(db).filter((l) => l && l.id && !l.elementDe && !(l.place && hygPlace(db, l.place))); return { elements: L.filter((l) => lieuGenre(l) === 'element'), pieces: L.filter((l) => lieuGenre(l) === 'piece') }; }
const elemDuLieu = (db, cle) => lieuxLocaux(db).elements.filter((l) => localActif(l) && elemCles(db, l).includes(cle));
