/* ============ NOMBRES SELON LA LANGUE (0.89.0-alpha.1, audit complet E-C1) ============
   Le moteur calcule et garde toujours des nombres « canoniques » (num, hasNum de 10-core : virgule ou point décimal, comme en français) ;
   ce fichier fait le lien avec ce que la personne tape et lit dans SA langue :
   - nombreLire(texte, langue) : texte tapé → forme canonique, ou refus quand la forme est ambiguë (« 4,300 » en anglais, « 4.300 » en
     allemand : 4 300 ou 4,3 ?) ou mal écrite (« 1,23.4 ») — jamais un nombre lu de travers en silence ;
   - nombreAffiche(canonique, langue) : valeur d'un champ dans la langue (« 43,5 » → « 43.5 » en anglais) ;
   - nombresLocaliser(texte, langue) : nombres d'un texte affiché (« 12,50 hL » → « 12.50 hL » en anglais).
   Règles retenues : séparateur décimal de la langue (point en anglais, virgule ailleurs) ; les milliers s'affichent toujours avec une
   espace (convention internationale, jamais ambiguë) ; en français, rien ne change (le point du pavé numérique reste un séparateur
   décimal : « 1.012 » = 1,012 ; aucune saisie n'y est refusée). Les données, les fichiers exportés et les textes gardés dans la base
   ne changent pas de forme. */
const NOMBRE_DECIMAL = { fr: ',', en: '.', es: ',', it: ',', de: ',', pt: ',' };
const nombreDecimal = (lg) => NOMBRE_DECIMAL[lg] || ',';
const NOMBRE_BLANCS = '\\s\\u00A0\\u202F\\u2009';
const NOMBRE_TETE_RE = new RegExp(`^(\\s*)([-+−]?)((?:\\d|[.,]\\d)[\\d.,'${NOMBRE_BLANCS}]*)([\\s\\S]*)$`);
const NOMBRE_GROUPE_RE = new RegExp(`['${NOMBRE_BLANCS}]`);
// tête numérique d'un texte (« 12,5 kg » → « 12,5 » + « kg ») ; null : le texte ne commence pas par un nombre (« pur », « env. 12 »)
function nombreDecoupe(texte) {
  const s = String(texte == null ? '' : texte); const m = NOMBRE_TETE_RE.exec(s);
  if (!m) return null;
  let tete = m[3]; let suite = m[4];
  // espaces et apostrophes de fin rendues à la suite (« 12 kg » : tête « 12 », suite « kg »)
  const fin = new RegExp(`['${NOMBRE_BLANCS}]+$`).exec(tete); if (fin) { suite = fin[0] + suite; tete = tete.slice(0, -fin[0].length); }
  return { avant: m[1], signe: m[2] === '−' ? '-' : m[2], tete, suite };
}
// groupes de milliers valides : premier groupe de 1 à 3 chiffres, les suivants de 3 chiffres exactement
const nombreGroupesOk = (parts) => /^\d{1,3}$/.test(parts[0]) && parts.slice(1).every((p) => /^\d{3}$/.test(p));
/* Lecture d'un texte tapé dans la langue lg :
   → { ok: true, canon, valeur, converti } : canon = texte lisible par le moteur ; il n'est réécrit (virgule décimale, sans séparateur de
     milliers, unité gardée) que si la forme tapée ne l'était pas (« 1,234.5 », « 4'300 ») ;
   → { ok: true, libre: true, canon } : le texte ne commence pas par un nombre (laissé tel quel) ;
   → { ok: false, raison: 'ambigu' | 'forme', texte, lectures } — jamais en français, où une forme inattendue est lue comme avant. */
function nombreLire(texte, lg) {
  const brut = String(texte == null ? '' : texte); const d = nombreDecoupe(brut);
  if (!d) return { ok: true, libre: true, canon: brut };
  const telQuel = () => ({ ok: true, canon: brut, valeur: num(brut) });
  const refus = (raison, lectures) => (lg === 'fr' || !lg ? telQuel() : { ok: false, raison, texte: d.signe + d.tete, lectures: lectures || [] });
  const D = nombreDecimal(lg);
  let t = d.tete; let converti = false;
  // espaces (et apostrophes) : seulement entre des groupes de milliers de la partie entière
  if (NOMBRE_GROUPE_RE.test(t)) {
    const i = t.search(/[.,]/); const entier = i < 0 ? t : t.slice(0, i); const reste = i < 0 ? '' : t.slice(i);
    const parts = entier.split(NOMBRE_GROUPE_RE);
    if (NOMBRE_GROUPE_RE.test(reste) || !nombreGroupesOk(parts)) return refus('forme'); // « 12 5 », « 1 23 »
    if (entier.indexOf("'") >= 0) converti = true; // l'apostrophe des milliers n'est pas lue par le moteur (l'espace l'est)
    t = parts.join('') + reste;
  }
  const seps = t.replace(/\d/g, '');
  let ent = t; let dec = null;
  if (seps.length === 1) {
    const i = t.indexOf(seps); const a = t.slice(0, i); const b = t.slice(i + 1);
    // l'autre séparateur que celui de la langue, suivi de trois chiffres : milliers ou décimales ? (« 4,300 » en anglais, « 4.300 » en
    // allemand) ; en français le point est toujours une décimale (pavé numérique)
    if (seps !== D && lg && lg !== 'fr' && b.length === 3 && /^[1-9]\d{0,2}$/.test(a)) return refus('ambigu', [a + b, `${a}${D}${b.replace(/0+$/, '') || '0'}`]);
    ent = a; dec = b;
  } else if (seps.length > 1) {
    const dernier = seps[seps.length - 1];
    if (seps.split('').every((c) => c === dernier)) { // « 1.234.567 », « 1,234,567 » : milliers seulement
      const parts = t.split(dernier);
      if (!nombreGroupesOk(parts)) return refus('forme');
      ent = parts.join('');
    } else { // les deux séparateurs : le dernier (une seule fois) est décimal, l'autre groupe les milliers
      const i = t.lastIndexOf(dernier); const parts = t.slice(0, i).split(dernier === ',' ? '.' : ',');
      if (t.indexOf(dernier) !== i || !nombreGroupesOk(parts)) return refus('forme');
      ent = parts.join(''); dec = t.slice(i + 1);
    }
    converti = true;
  }
  const valeur = parseFloat(`${d.signe}${ent || '0'}${dec ? `.${dec}` : ''}`);
  const canon = converti ? `${d.avant}${d.signe}${ent}${dec !== null ? `,${dec}` : ''}${d.suite}` : brut;
  return { ok: true, canon, converti, valeur: Number.isFinite(valeur) ? valeur : 0 };
}
/* 0.184.0-alpha.1 : champ d'un nombre ENTIER (flacons, caisses, cartons, cols). Un séparateur suivi de groupes de trois chiffres y est
   toujours celui des milliers (« 1,300 » en anglais, « 1.300 » en allemand, « 1 300 » : 1300) : plus de refus pour forme ambiguë, puisqu'un
   entier n'a pas de décimales. Toute autre forme est lue comme un nombre ordinaire (le moteur refuse un nombre à virgule). */
function entierLire(texte, lg) {
  const d = nombreDecoupe(texte);
  if (d && !d.suite.trim() && new RegExp(`^[1-9]\\d{0,2}([.,'${NOMBRE_BLANCS}])\\d{3}(?:\\1\\d{3})*$`).test(d.tete)) { const canon = d.signe + d.tete.replace(/\D/g, ''); return { ok: true, canon, converti: true, valeur: num(canon) }; }
  return nombreLire(texte, lg);
}
/* 0.197.0-alpha.1 : unité tapée avec le nombre dans un champ qui a sa propre unité. r = lecture (nombreLire) ; « 2 t » dans un champ en kg
   → 2000, « 4300 L » dans un champ en hL → 43 ; unité d'une autre grandeur (« 3 kg » dans un champ en L) → refus ; un mot qui n'est pas une
   unité connue (« 25 sacs ») ne change rien. Table des unités : IA_UNITES (17a). */
function nombreUnite(r, unite) {
  if (!r || !r.ok || r.libre || !unite) return r; const d = nombreDecoupe(r.canon); const s = d ? d.suite.trim() : ''; if (!s) return r;
  if (!IA_UNITES[iaUniteCle(s)] || !IA_UNITES[iaUniteCle(unite)]) return r; const f = iaUniteFacteur(s, unite);
  if (f == null) return { ok: false, raison: 'unite', texte: r.canon.trim(), unite, lectures: [] };
  const v = Math.round(num(d.signe + d.tete) * f * 1e9) / 1e9; return { ...r, canon: String(v).replace('.', ','), valeur: v, unite: s };
}
// valeur canonique d'un champ → texte montré dans la langue (français : inchangé)
function nombreAffiche(canon, lg) {
  const s = String(canon == null ? '' : canon); if (!lg || lg === 'fr' || !s) return s;
  const d = nombreDecoupe(s); if (!d || !/^\d*[.,]\d*$/.test(d.tete)) return s; // un seul séparateur, sans espace : la décimale
  return d.avant + d.signe + d.tete.replace(/[.,]/, nombreDecimal(lg)) + d.suite;
}
// nombres d'un texte affiché, écrits à la française par le moteur (« 4 300,5 », « 12,50 ») → séparateur décimal de la langue ;
// les milliers gardent leur espace. Seul l'anglais change (point décimal).
const NOMBRES_FR_RE = /(^|[^\d.,])(\d+),(\d+)(?![\d,]|\.\d)/g;
const nombresALocaliser = (texte, lg) => lg === 'en' && typeof texte === 'string' && /\d,\d/.test(texte);
function nombresLocaliser(texte, lg) {
  if (!nombresALocaliser(texte, lg)) return texte; // virgule décimale et espace des milliers partout ailleurs : rien à changer
  return texte.replace(NOMBRES_FR_RE, '$1$2.$3');
}
// 0.197.0-alpha.1 : zone de données (translate="no") — seuls un nombre seul et un nombre suivi d'une unité changent (« Cuve 3 · 12,50 hL ») ;
// un n° de lot, un nom ou un code qui contient une virgule reste tel quel
const NOMBRE_DONNEE_RE = /(^|[^\d.,A-Za-z])(\d+),(\d+)(?=[ \u00a0\u202f]?(?:hL|mL|cL|L|kg|mg|g|t|%|°C|bar|ha|hl|€)(?![A-Za-zÀ-ÿ\d]))/g;
const NOMBRE_SEUL_RE = /^\s*[-+−]?\d+(?:[ \u00a0\u202f]\d{3})*,\d+\s*$/;
function nombresDonneesLocaliser(texte, lg) {
  if (!nombresALocaliser(texte, lg)) return texte;
  return NOMBRE_SEUL_RE.test(texte) ? nombresLocaliser(texte, lg) : texte.replace(NOMBRE_DONNEE_RE, '$1$2.$3');
}
// textes du refus sous un champ : %1 = ce qui a été tapé, %2 et %3 = les deux lectures possibles (écrites dans la langue)
const NOMBRE_REFUS_TEXTES = {
  ambigu: 'Nombre ambigu : « %1 » peut se lire %2 ou %3. Écrivez-le sans séparateur de milliers.',
  forme: 'Nombre mal écrit : « %1 ». Exemple : %2.',
  unite: 'Unité différente : « %1 » ne se convertit pas en %2.',
};
function nombreRefusTexte(r, lg, T) {
  if (!r || r.ok) return '';
  const tr = typeof T === 'function' ? T : (x) => x;
  const L = r.lectures || []; const ex = `1234${nombreDecimal(lg)}5`;
  return tr(NOMBRE_REFUS_TEXTES[r.raison] || NOMBRE_REFUS_TEXTES.forme).replace('%1', () => r.texte).replace('%2', () => (r.raison === 'ambigu' ? L[0] : r.raison === 'unite' ? r.unite : ex)).replace('%3', () => L[1] || '');
}
const NOMBRE_REFUS_ENREGISTRER = 'Un nombre est ambigu ou mal écrit : corrigez-le avant d’enregistrer.';
