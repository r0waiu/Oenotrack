/* ============ NOMS DES INTRANTS EN MINUSCULES (0.76.0-alpha.1) ============
   Demande de l'exploitation : « premier caractère majuscule puis minuscule, sauf les raccourcis (Lysis UC, Vitilevure DV10, IOC fresh) ».
   Choix validés : catalogues et base (une fois, tracé), mots de trois lettres en capitales gardés (MPF, EPL, ALS), aussi les produits
   d'hygiène, les produits de maintenance et les fournisseurs.
   - seul un nom écrit **entièrement en capitales** change : un nom qui contient une minuscule (saisi ainsi) n'est jamais touché ;
   - premier mot : majuscule puis minuscules ; mots suivants en minuscules ;
   - gardés tels quels : mots avec un chiffre (DV10, X5, 6 %), mots de une à trois lettres (UC, MPF), sigles connus (SOEC, PVPP) ;
   - petits mots courants (de, du, des, et, sur, par, vin…) en minuscules même s'ils ont trois lettres au plus ;
   - unités après un nombre écrites comme d'usage (150 g/L, 25 kg, 10 mL) ;
   - fournisseurs : chaque mot avec sa majuscule (noms propres : Martin Vialatte), mêmes exceptions.
   Migration : nomsCasseMigrer (normalizeDb, une fois) — produits, produits d'hygiène, produits de maintenance, fournisseurs, lignes
   des catalogues importés ; trace settings.nomsCasse076 = { version, le, changements [{ coll, id, de, a }] } (le nom d'origine reste lisible). */
const NOMS_CASSE_MIN = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'et', 'ou', 'un', 'une', 'sur', 'par', 'pour', 'sans', 'avec', 'dans', 'of', 'the', 'and', 'for', 'with', 'y', 'con', 'di', 'del', 'da', 'vin', 'vins', 'gel', 'sel', 'mix', 'max', 'eau', 'air', 'bag', 'box', 'pro', 'top', 'one', 'new', 'plus', 'pot', 'sac', 'kit', 'net', 'bio', 'red', 'oak', 'be', 'no', 'by', 'duo', 'ice', 'old', 'fun', 'end', 'gum', 'age', 'in', 'do', 'or', 'cru', 'all', 'up', 'to', 'on', 'dry', 'low', 'pur']);
const NOMS_CASSE_SIGLES = new Set(['SOEC', 'PVPP', 'EDTA', 'CIVC', 'INAO', 'SARL', 'EURL', 'SCEA', 'GAEC', 'EARL']);
// fournisseurs (une majuscule à chaque mot) : seuls articles et prépositions restent en minuscules
const NOMS_CASSE_LIAISON = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'et', 'ou', 'sur', 'par', 'pour', 'of', 'the', 'and', 'for', 'y', 'di', 'del', 'da']);
const NOMS_CASSE_UNITES = { KG: 'kg', MG: 'mg', MM: 'mm', G: 'g', ML: 'mL', CL: 'cL', HL: 'hL', L: 'L', UI: 'UI', U: 'u' };
// un nom ne change que s'il a des lettres et aucune minuscule
const nomToutCapitales = (s) => /\p{Lu}/u.test(String(s || '')) && !/\p{Ll}/u.test(String(s || ''));
const nomsCasseMaj = (p) => p.charAt(0).toLocaleUpperCase('fr') + p.slice(1);
// un mot (suite de lettres et de chiffres, avec tirets et apostrophes) ; `debut` = premier mot du nom ; `chaque` = majuscule à chaque mot
function nomsCasseMot(w, debut, chaque) {
  if (NOMS_CASSE_SIGLES.has(w)) return w;
  const parts = w.split(/(['’-])/);
  if (parts.length === 1) {
    if (/\p{Nd}/u.test(w)) return w; // DV10, X5, 6 (un exposant « ² » n'est pas un chiffre)
    if (w.length <= 3 && !NOMS_CASSE_MIN.has(w.toLocaleLowerCase('fr'))) return w; // raccourci : UC, MPF, IOC
  }
  // mot composé (tiret, apostrophe) : gardé entier s'il contient un code (chiffre, raccourci, lettre seule) — SR-3D, BI-ACTIV, D-ONE
  const morceaux = parts.filter((p) => p && !/^['’-]$/.test(p));
  if (morceaux.some((p) => /\p{Nd}/u.test(p) || NOMS_CASSE_SIGLES.has(p) || p.length === 1 || (p.length <= 3 && !NOMS_CASSE_MIN.has(p.toLocaleLowerCase('fr'))))) {
    if (!(morceaux.length === 2 && parts[1] !== '-' && morceaux[0].length === 1)) return w; // sauf l'élision « D'AMMONIUM »
  }
  let premier = true;
  return parts.map((p) => {
    if (/^['’-]$/.test(p) || !p) return p;
    const l = p.toLocaleLowerCase('fr'); const liaison = NOMS_CASSE_LIAISON.has(l);
    // fournisseurs : chaque partie (Lamothe-Abiet, l'Arome), sauf une liaison qui n'ouvre pas le nom
    const r = (premier && debut) || (chaque && !liaison) ? nomsCasseMaj(l) : l;
    premier = false; return r;
  }).join('');
}
// nom mis en forme (inchangé s'il n'est pas tout en capitales) ; o.chaque : une majuscule à chaque mot (fournisseurs)
function nomCasse(nom, o) {
  const s = String(nom == null ? '' : nom);
  if (!nomToutCapitales(s)) return s;
  const chaque = !!(o && o.chaque); let n = 0;
  const r = s.replace(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu, (w) => nomsCasseMot(w, n++ === 0, chaque));
  // unités après un nombre : « 150 G/L » → « 150 g/L », « 25 KG » → « 25 kg »
  return r.replace(/(?<![\p{L}\p{N}.,-])(\d+(?:[.,]\d+)?\s?)(KG|MG|MM|ML|CL|HL|UI|G|L|U)(?:\/(HL|KG|L|G|U))?(?![\p{L}])/gu, (m, a, u, v) => `${a}${NOMS_CASSE_UNITES[u]}${v ? `/${NOMS_CASSE_UNITES[v]}` : ''}`);
}
const nomFournisseurCasse = (nom) => nomCasse(nom, { chaque: true });
// collections touchées par la migration : [collection, clé du nom, mise en forme]
const NOMS_CASSE_COLLS = [['produits', nomCasse], ['produitsHygiene', nomCasse], ['produitsMaintenance', nomCasse], ['fournisseurs', nomFournisseurCasse]];
// migration une fois (normalizeDb) : noms tout en capitales mis en forme, trace du nom d'origine ; un nom réglé en minuscules n'est jamais touché
function nomsCasseMigrer(db) {
  if (!db || !db.settings || db.settings.nomsCasse076) return [];
  const ch = []; // objets remplacés, jamais modifiés en place (la base reçue par normalizeDb reste intacte)
  NOMS_CASSE_COLLS.forEach(([coll, f]) => { if (!Array.isArray(db[coll])) return; db[coll] = db[coll].map((x) => {
    if (!x || typeof x.nom !== 'string') return x; const a = f(x.nom); if (a === x.nom) return x; ch.push({ coll, id: x.id || '', de: x.nom, a }); return { ...x, nom: a };
  }); });
  if (Array.isArray(db.catalogues)) db.catalogues = db.catalogues.map((c) => {
    if (!c || typeof c !== 'object') return c; let n = c;
    if (typeof c.fournisseur === 'string') { const a = nomFournisseurCasse(c.fournisseur); if (a !== c.fournisseur) { ch.push({ coll: 'catalogues', id: c.id || '', de: c.fournisseur, a, cle: 'fournisseur' }); n = { ...n, fournisseur: a }; } }
    if (Array.isArray(c.lignes)) { let chg = false; const L = c.lignes.map((l) => { if (!l || typeof l.nom !== 'string') return l; const a = nomCasse(l.nom); if (a === l.nom) return l; chg = true; ch.push({ coll: 'catalogues', id: `${c.id || ''}:${l.id || ''}`, de: l.nom, a }); return { ...l, nom: a }; }); if (chg) n = { ...n, lignes: L }; }
    return n;
  });
  db.settings.nomsCasse076 = { version: APP_VERSION, le: new Date().toISOString(), changements: ch };
  return ch;
}
