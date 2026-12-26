/* ============ NUMÉRO DE PESÉE PAR QUAI (0.203.0-alpha.1, audit L2-08) : « A-12 » quand plusieurs appareils pèsent ============
   Deux quais sans réseau donnaient les mêmes numéros, puis l'un changeait sans le dire. Choix de l'exploitation : une lettre par quai,
   seulement quand plusieurs appareils pèsent. Chaque appareil qui pèse a un identifiant et une lettre (réglage de l'appareil : 60s) ;
   ils sont notés avec chaque pesée et chaque marc saisis ici : pesee.quai = { ap, l } (marc.quai de même). Dès qu'un autre quai a pesé
   dans la même vendange, le numéro porte la lettre : quai.n (rang dans la suite de ce quai) et quai.a (année de la vendange) sont
   ajoutés, et « num » reçoit le même rang, lu par les versions antérieures (elles ne connaissent que des nombres). Le numéro affiché
   vient de quai.l et quai.n : une version antérieure qui changerait « num » en corrigeant la pesée ne change pas le numéro donné.
   Sans appareil connu (moteur seul, version antérieure) : numérotation d'avant, rien d'ajouté. */
const QUAI_LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'.split(''); // sans I ni O, lus 1 et 0 sur un ticket
const quaiLettreNorm = (s) => { const x = norm(String(s || '')).trim().toUpperCase(); return QUAI_LETTRES.includes(x) ? x : ''; };
let _quaiAppareil = null; // { ap, lettre } : posé par l'interface ; lettre '' = choisie d'office
const quaiAppareilPoser = (q) => { _quaiAppareil = q && q.ap ? { ap: String(q.ap), lettre: quaiLettreNorm(q.lettre) } : null; return _quaiAppareil; };
const quaiAppareil = () => _quaiAppareil;
const regObjetDe = (o) => (o && (o.type === 'apport' ? 'pesee' : o.type === 'pressurage' ? 'marc' : '')) || '';
// quai noté avec une saisie : { ap, l, n (0 = numéro sans lettre), a } ou null
function quaiDe(x) { const q = x && x.quai; const l = q && typeof q === 'object' ? quaiLettreNorm(q.l) : ''; return l ? { ap: String(q.ap || ''), l, n: Number.isInteger(num(q.n)) && num(q.n) > 0 ? num(q.n) : 0, a: num(q.a) } : null; }
// numéro d'une pesée ou d'un marc : « A-12 », ou le nombre d'avant ; undefined sans numéro
function regNum(o) {
  const x = o && o[regObjetDe(o)]; if (!x) return undefined;
  const q = quaiDe(x); return q && q.n && q.a === yearOf(o.date) ? `${q.l}-${q.n}` : x.num;
}
const regNumJournal = (j) => (j && (j.numero || j.num)) || null;
const regNumLire = (s) => { const m = /^([a-z])\s*[-–‑]?\s*(\d+)$/i.exec(String(s || '').trim()); const l = m ? quaiLettreNorm(m[1]) : ''; return l && num(m[2]) > 0 ? `${l}-${num(m[2])}` : ''; };
// ordre du registre : numéros sans lettre, puis chaque quai dans l'ordre de sa suite
function regNumCompare(a, b) {
  const c = (o) => { const x = o && o[regObjetDe(o)]; const q = quaiDe(x); return q && q.n && q.a === yearOf(o.date) ? [q.l, q.n] : ['', num((x || {}).num)]; };
  const x = c(a); const y = c(b); return x[0] === y[0] ? x[1] - y[1] : x[0] < y[0] ? -1 : 1;
}
// saisie faite avant une autre (cumul d'un ticket) : par numéro sur la même suite, sinon par date et heure
function regAvant(x, o) {
  const cle = (r) => { const n = regNum(r); return typeof n === 'string' ? n.split('-')[0] : ''; };
  const px = (x[regObjetDe(x)] || {}); const po = (o[regObjetDe(o)] || {});
  if (cle(x) === cle(o) && num(px.num) > 0 && num(po.num) > 0) return regNumCompare(x, o) < 0;
  const h = (r, p) => `${r.date} ${p.heure || p.heureDebut || ''}`; return h(x, px) < h(o, po);
}
// saisies du registre qui portent un quai, de l'année donnée et de la précédente
const quaiSaisies = (db, annee) => (db.ops || []).filter((o) => { const k = regObjetDe(o); return !!k && !!o[k] && !!quaiDe(o[k]) && (!annee || Math.abs(yearOf(o.date) - annee) <= 1); }).map((o) => { const k = regObjetDe(o); return { o, objet: k, q: quaiDe(o[k]), le: String(o[k].saisiLe || `${o.date}T${o[k].heure || o[k].heureDebut || ''}`) }; });
// quais vus dans la base : [{ ap, l, n (saisies), depuis }]
function quaisVus(db, annee) {
  const m = new Map(); quaiSaisies(db, annee).forEach(({ q, le }) => { const k = `${q.ap}|${q.l}`; const x = m.get(k) || { ap: q.ap, l: q.l, n: 0, depuis: le }; x.n += 1; if (le < x.depuis) x.depuis = le; m.set(k, x); });
  return [...m.values()].sort((a, b) => (a.l < b.l ? -1 : a.l > b.l ? 1 : a.depuis < b.depuis ? -1 : 1));
}
// lettre de cet appareil : celle qu'il a choisie ; d'office, la dernière qu'il a utilisée — cédée à l'appareil qui l'a prise le premier si
// deux appareils hors réseau ont pris la même —, sinon la première lettre libre
function quaiLettre(db, annee) {
  const Q = _quaiAppareil; if (!Q) return ''; if (Q.lettre) return Q.lettre;
  const V = quaisVus(db, annee || yearOf(todayISO())); const miens = V.filter((x) => x.ap === Q.ap); const autres = V.filter((x) => x.ap !== Q.ap);
  const garde = miens.filter((x) => !autres.some((y) => y.l === x.l && (y.depuis < x.depuis || (y.depuis === x.depuis && y.ap < x.ap))));
  if (garde.length) return garde[garde.length - 1].l;
  return QUAI_LETTRES.find((l) => !V.some((x) => x.l === l)) || QUAI_LETTRES[QUAI_LETTRES.length - 1];
}
const quaiToujours = (db) => ((db.settings || {}).pressoir || {}).quais === 'toujours';
// un autre quai a-t-il déjà saisi (pesées, ou marcs) dans cette vendange ? → le numéro porte la lettre ; une fois la lettre mise, elle
// reste jusqu'à la fin de la vendange (saisie de l'autre quai annulée ou renumérotée ici)
const quaiAvecLettre = (db, objet, annee, l) => quaiToujours(db) || quaiSaisies(db, annee).some((s) => s.objet === objet && yearOf(s.o.date) === annee && ((s.q.n && s.q.a === annee) || (s.q.ap !== _quaiAppareil.ap && s.q.l !== l)));
// prochain numéro → { num, quai (à écrire, null sans appareil connu), texte }
function regNumProchain(db, objet, annee) {
  const l = quaiLettre(db, annee); if (!l) { const n = numeroSuivant(db, objet, annee); return { num: n, quai: null, texte: n }; }
  const quai = { ap: _quaiAppareil.ap, l };
  if (!quaiAvecLettre(db, objet, annee, l)) { const n = numeroSuivant(db, objet, annee); return { num: n, quai, texte: n }; }
  // suite de ce quai : ses propres saisies, celles sans quai connu (d'avant la 0.203), ses annulations
  const t = objet === 'pesee' ? 'apport' : 'pressurage'; let m = 0;
  (db.ops || []).forEach((o) => { const x = o.type === t && yearOf(o.date) === annee ? o[objet] : null; if (!x) return; const q = quaiDe(x); if (q && q.n && q.a === annee) { if (q.l === l) m = Math.max(m, q.n); } else if (!q || q.l === l || q.ap === quai.ap) m = Math.max(m, num(x.num)); });
  (db.journalPressoir || []).forEach((j) => { if (!j || j.objet !== objet || j.action !== 'annulation' || num(j.annee) !== annee) return; const s = regNumLire(j.numero); if (!s) m = Math.max(m, num(j.num)); else if (s.startsWith(`${l}-`)) m = Math.max(m, num(s.slice(2))); });
  const n = m + 1; return { num: n, quai: { ...quai, n, a: annee }, texte: `${l}-${n}` };
}
// numéro donné à une saisie (x = o.pesee ou o.marc)
function regNumPoser(db, x, objet, annee) { const p = regNumProchain(db, objet, annee); x.num = p.num; if (p.quai) x.quai = p.quai; else if (x.quai) delete x.quai; return p; }
// recherche : « 12 » trouve le n° 12 et A-12 ; « A-12 », « a12 » seulement celui-là
const regNumTrouve = (o, n, texte) => { const x = regNum(o); if (x === undefined || x === null) return false; if (texte) return x === texte; return n !== null && n !== undefined && (typeof x === 'string' ? Number(x.split('-')[1]) === n : num(x) === n); };
