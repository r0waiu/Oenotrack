/* ============ BALANCE RELIÉE : LECTURE DES TRAMES D'UN INDICATEUR DE PESAGE (0.201.0-alpha.1) ============
   Demande de l'exploitation (« lecture directe de la balance ») ; choix validés du 25/12/2026 : marque et liaison pas encore connues
   → un réglage général avec un écran d'essai qui montre ce que la balance envoie ; pendant la pesée « Poids en direct + Prendre »
   (le poids n'est jamais reporté d'office).
   Moteur sans interface, testable en Node : découpe du flux en lignes, lecture d'une ligne (poids en kg, stable ou non, brut ou net),
   stabilité (drapeau de la trame, sinon n lectures égales de suite), garde-fous de « Prendre », réglage de l'appareil.
   - réglage : localStorage BALANCE_CLE (dans APPAREIL_PREFS_PURGE), jamais dans la base ;
   - dans la base, seulement la trace pesee.lu = { brut?: true, tare?: true } (poids repris de la balance et non tapé) ; elle tombe dès
     que la valeur est retapée ; une version antérieure garde le champ ;
   - formats : aucun n'est certifié — écrits d'après les usages répandus des indicateurs, tous « à vérifier sur votre balance » ;
   - Œnotrack n'étalonne rien : la balance et son indicateur font foi.
   Interface : 60s-balance.jsx (liaison Web Serial, écran d'essai, bandeau du formulaire de pesée). */
const BALANCE_CLE = 'oenotrack-balance';
const BALANCE_VITESSES = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200];
const BALANCE_PARITES = [['none', 'Aucune'], ['even', 'Paire'], ['odd', 'Impaire']];
const BALANCE_FLUX = [['none', 'Aucun'], ['hardware', 'Matériel (RTS / CTS)']];
const BALANCE_FINS = [['auto', 'Automatique (CR, LF ou ETX)'], ['crlf', 'CR LF'], ['cr', 'CR'], ['lf', 'LF'], ['etx', 'ETX']];
// formats de trame : [id, libellé, aide] — tous à vérifier sur la balance (BALANCE_A_VERIFIER)
const BALANCE_FORMATS = [
  ['general', 'Général : le nombre de la ligne', 'Le nombre de la ligne, avec sa virgule ou son point, son signe et son unité (kg, g, t, lb) ; mots de stabilité courants (ST, US, S, D).'],
  ['virgules', 'Champs séparés par des virgules (ST,GS,+001234.5kg)', 'État (ST stable, US instable, OL surcharge), puis brut ou net (GS, NT), puis le poids et son unité.'],
  ['continu', 'Trame continue à mots d’état (type Toledo)', 'Début de texte, trois mots d’état, six chiffres de poids, six chiffres de tare.'],
  ['sbi', 'Ligne à largeur fixe (type Sartorius SBI)', 'Signe, poids, puis l’unité : elle n’est écrite que si le poids est stable.'],
  ['position', 'Nombre à une position fixe de la ligne', 'Le nombre est lu entre deux positions de la ligne.'],
  ['expression', 'Nombre trouvé par une expression', 'Expression rationnelle simple : le nombre est sa première parenthèse, sinon tout ce qu’elle trouve.'],
];
const BALANCE_UNITES = [['kg', 1], ['g', 0.001], ['t', 1000], ['lb', 0.45359237]];
const BALANCE_A_VERIFIER = 'Format à vérifier sur votre balance : Œnotrack ne l’a essayé sur aucun indicateur.';
const BALANCE_NON_ETALONNE = 'Non étalonné par Œnotrack : la balance et son indicateur font foi.';
const BALANCE_SANS_SERIE = 'Ce navigateur ne sait pas lire un port série (Firefox, Safari, iPhone et iPad) : le poids se saisit à la main, comme avant. La lecture directe demande Chrome ou Edge.';
const BALANCE_TAMPON_MAX = 256; const BALANCE_JOURNAL_MAX = 30; const BALANCE_LIGNE_MAX = 200; const BALANCE_COMMANDE_MAX = 16; const BALANCE_EXPRESSION_MAX = 80;
const BALANCE_DEFAUT = { actif: false, vitesse: 9600, bits: 8, parite: 'none', arret: 1, flux: 'none', fin: 'auto', format: 'general', debut: 1, longueur: 8, expression: '', unite: 'kg', coef: 1, arrondi: 0, commande: '', demandeMs: 1000, muetMs: 3000, stableN: 3, porteeMin: 0, porteeMax: 0, port: null };
const balanceDans = (L, v) => L.some((x) => (Array.isArray(x) ? x[0] : x) === v);
const balanceEntre = (x, a, b, d) => (hasNum(x) && num(x) >= a && num(x) <= b ? num(x) : d);

/* ---------- réglage de l'appareil ---------- */
// lecture tolérante : une valeur inconnue ou hors limites reprend celle d'origine ; les champs inconnus (version plus récente) sont gardés
function balanceReglageNorm(x) {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; const D = BALANCE_DEFAUT; const p = o.port && typeof o.port === 'object' ? o.port : null;
  return { ...o, actif: o.actif === true, vitesse: BALANCE_VITESSES.includes(num(o.vitesse)) ? num(o.vitesse) : D.vitesse, bits: num(o.bits) === 7 ? 7 : 8, parite: balanceDans(BALANCE_PARITES, o.parite) ? o.parite : D.parite, arret: num(o.arret) === 2 ? 2 : 1,
    flux: balanceDans(BALANCE_FLUX, o.flux) ? o.flux : D.flux, fin: balanceDans(BALANCE_FINS, o.fin) ? o.fin : D.fin, format: balanceDans(BALANCE_FORMATS, o.format) ? o.format : D.format,
    debut: Math.round(balanceEntre(o.debut, 1, BALANCE_LIGNE_MAX, D.debut)), longueur: Math.round(balanceEntre(o.longueur, 1, 20, D.longueur)), expression: typeof o.expression === 'string' && balanceExpression(o.expression) ? o.expression : '',
    unite: balanceDans(BALANCE_UNITES, o.unite) ? o.unite : D.unite, coef: hasNum(o.coef) && num(o.coef) > 0 && num(o.coef) <= 100000 ? num(o.coef) : D.coef, arrondi: balanceEntre(o.arrondi, 0, 1000, D.arrondi),
    commande: typeof o.commande === 'string' && balanceCommandeOctets(o.commande).ok ? o.commande : '', demandeMs: Math.round(balanceEntre(o.demandeMs, 200, 10000, D.demandeMs)), muetMs: Math.round(balanceEntre(o.muetMs, 0, 60000, D.muetMs)),
    stableN: Math.round(balanceEntre(o.stableN, 2, 10, D.stableN)), porteeMin: balanceEntre(o.porteeMin, 0, 1e6, D.porteeMin), porteeMax: balanceEntre(o.porteeMax, 0, 1e6, D.porteeMax),
    port: p ? { cle: String(p.cle || '').slice(0, 80), nom: String(p.nom || '').slice(0, 80) } : null };
}
// réglage saisi dans l'écran d'essai (textes du formulaire) → fail(msg, { champ }) ou okr({ reglage })
function balanceReglageSet(avant, s) {
  s = s || {}; const n = (k) => (s[k] !== undefined ? s[k] : avant && avant[k] !== undefined ? avant[k] : BALANCE_DEFAUT[k]); const refus = (msg, champ) => fail(msg, { champ });
  if (!BALANCE_VITESSES.includes(num(n('vitesse')))) return refus('Vitesse inconnue : de 1 200 à 115 200 bauds.', 'vitesse');
  if (![7, 8].includes(num(n('bits')))) return refus('Bits de données : 7 ou 8.', 'bits');
  if (!balanceDans(BALANCE_PARITES, n('parite'))) return refus('Parité inconnue.', 'parite');
  if (![1, 2].includes(num(n('arret')))) return refus('Bits d’arrêt : 1 ou 2.', 'arret');
  if (!balanceDans(BALANCE_FINS, n('fin'))) return refus('Fin de ligne inconnue.', 'fin');
  if (!balanceDans(BALANCE_FORMATS, n('format'))) return refus('Format de trame inconnu.', 'format');
  if (n('format') === 'position' && !(Number.isInteger(num(n('debut'))) && num(n('debut')) >= 1 && num(n('debut')) <= BALANCE_LIGNE_MAX)) return refus('Position du nombre : son premier caractère, de 1 à 200.', 'debut');
  if (n('format') === 'position' && !(Number.isInteger(num(n('longueur'))) && num(n('longueur')) >= 1 && num(n('longueur')) <= 20)) return refus('Longueur du nombre : de 1 à 20 caractères.', 'longueur');
  if (n('format') === 'expression' && !balanceExpression(n('expression'))) return refus('Expression illisible : par exemple « ([0-9.]+) kg » (80 caractères au plus).', 'expression');
  if (!balanceDans(BALANCE_UNITES, n('unite'))) return refus('Unité inconnue : kg, g, t ou lb.', 'unite');
  if (!(hasNum(n('coef')) && num(n('coef')) > 0 && num(n('coef')) <= 100000)) return refus('Coefficient : un nombre au-dessus de zéro (1 = le poids tel que lu).', 'coef');
  if (String(n('arrondi')).trim() !== '' && !(hasNum(n('arrondi')) && num(n('arrondi')) >= 0 && num(n('arrondi')) <= 1000)) return refus('Arrondi : un pas en kg (0 = sans arrondi).', 'arrondi');
  const c = balanceCommandeOctets(String(n('commande') || '')); if (!c.ok) return refus(c.msg, 'commande');
  if (c.octets.length && !(hasNum(n('demandeMs')) && num(n('demandeMs')) >= 200 && num(n('demandeMs')) <= 10000)) return refus('Demande du poids : toutes les 0,2 à 10 secondes.', 'demandeMs');
  if (!(hasNum(n('muetMs')) && num(n('muetMs')) >= 0 && num(n('muetMs')) <= 60000)) return refus('Délai sans trame : de 0 (jamais) à 60 secondes.', 'muetMs');
  if (!(Number.isInteger(num(n('stableN'))) && num(n('stableN')) >= 2 && num(n('stableN')) <= 10)) return refus('Lectures égales de suite : de 2 à 10.', 'stableN');
  const mn = String(n('porteeMin') === undefined ? '' : n('porteeMin')).trim() === '' ? 0 : n('porteeMin'); const mx = String(n('porteeMax') === undefined ? '' : n('porteeMax')).trim() === '' ? 0 : n('porteeMax');
  if (!(hasNum(mn) && num(mn) >= 0)) return refus('Portée : le poids le plus petit, en kg.', 'porteeMin');
  if (!(hasNum(mx) && num(mx) >= 0)) return refus('Portée : le poids le plus grand, en kg (0 = non réglée).', 'porteeMax');
  if (num(mx) > 0 && num(mn) >= num(mx)) return refus('Portée : le plus petit poids doit être inférieur au plus grand.', 'porteeMax');
  const r = balanceReglageNorm({ ...(avant || {}), ...s, vitesse: num(n('vitesse')), bits: num(n('bits')), arret: num(n('arret')), debut: num(n('debut')), longueur: num(n('longueur')), coef: num(n('coef')), arrondi: num(n('arrondi')), demandeMs: num(n('demandeMs')), muetMs: num(n('muetMs')), stableN: num(n('stableN')), porteeMin: num(mn), porteeMax: num(mx) });
  return okr({ reglage: r });
}
// expression simple : compilée une fois, jamais plus de 80 caractères ; null si elle est illisible
function balanceExpression(e) {
  const s = String(e || ''); if (!s.trim() || s.length > BALANCE_EXPRESSION_MAX) return null;
  try { return new RegExp(s); } catch (x) { return null; }
}
// réglages du port pour navigator.serial (noms de l'API)
const balanceSerieOptions = (r) => ({ baudRate: r.vitesse, dataBits: r.bits, stopBits: r.arret, parity: r.parite, flowControl: r.flux, bufferSize: 1024 });

/* ---------- port retenu sur l'appareil ---------- */
// clé d'un port d'après ce que le navigateur en dit (getInfo) : adaptateur USB, Bluetooth série, sinon port série sans identité
function balancePortCle(info) {
  const i = info || {}; const h = (x) => Number(x).toString(16).padStart(4, '0');
  if (i.usbVendorId !== undefined && i.usbVendorId !== null) return `usb:${h(i.usbVendorId)}:${h(i.usbProductId || 0)}`;
  if (i.bluetoothServiceClassId) return `bt:${String(i.bluetoothServiceClassId).toLowerCase()}`;
  return 'serie';
}
const balancePortNom = (info) => { const k = balancePortCle(info); return k.startsWith('usb:') ? `USB ${k.slice(4)}` : k.startsWith('bt:') ? 'Bluetooth' : 'Port série'; };
// parmi les ports déjà accordés par le navigateur, celui du réglage : même clé (le premier) ; sans réglage, le seul port accordé ; sinon -1
function balancePortTrouver(infos, port) {
  const K = (infos || []).map(balancePortCle); if (port && port.cle) return K.indexOf(port.cle);
  return K.length === 1 ? 0 : -1;
}

/* ---------- commande de demande de poids (balances qui ne parlent que sur demande) ---------- */
const BALANCE_CODES = { NUL: 0, STX: 2, ETX: 3, EOT: 4, ENQ: 5, ACK: 6, LF: 10, CR: 13, DC1: 17, DC2: 18, DC3: 19, DC4: 20, NAK: 21, ESC: 27 };
// message de refus gardé dans une constante : il contient une barre oblique inverse (lu tel quel par le contrôle des messages traduits)
const BAL_COMMANDE_REFUS = 'Commande illisible : lettres et chiffres sans accent, <CR>, <LF>, <ENQ>, <ESC> ou \\x05.';
// « P<CR><LF> », « \x05 », « S\r\n » → octets ; ASCII seulement, 16 octets au plus
function balanceCommandeOctets(texte) {
  const s = String(texte || ''); const o = []; let i = 0;
  while (i < s.length) {
    const c = s[i]; const m = /^<([A-Za-z0-9]{2,3})>/.exec(s.slice(i)); const x = /^\\x([0-9a-fA-F]{2})/.exec(s.slice(i));
    if (m && BALANCE_CODES[m[1].toUpperCase()] !== undefined) { o.push(BALANCE_CODES[m[1].toUpperCase()]); i += m[0].length; }
    else if (x) { o.push(parseInt(x[1], 16)); i += 4; }
    else if (c === '\\' && 'rnt'.includes(s[i + 1] || '?')) { o.push({ r: 13, n: 10, t: 9 }[s[i + 1]]); i += 2; }
    else if (s.charCodeAt(i) >= 32 && s.charCodeAt(i) < 127) { o.push(s.charCodeAt(i)); i += 1; }
    else return fail(BAL_COMMANDE_REFUS, { champ: 'commande' });
  }
  if (o.length > BALANCE_COMMANDE_MAX) return fail('Commande trop longue : 16 caractères au plus.', { champ: 'commande' });
  return okr({ octets: o });
}

/* ---------- ce que la balance envoie, montré tel quel ---------- */
const balanceHex = (s) => [...String(s || '')].map((c) => (c.charCodeAt(0) & 255).toString(16).padStart(2, '0').toUpperCase()).join(' ');
const BALANCE_NOMS = Object.fromEntries(Object.entries(BALANCE_CODES).map(([k, v]) => [v, k]));
const balanceVisible = (s) => [...String(s || '')].map((c) => { const n = c.charCodeAt(0); return n < 32 || n === 127 ? `<${BALANCE_NOMS[n] || n.toString(16).padStart(2, '0').toUpperCase()}>` : c; }).join('');
// octets reçus → texte (un caractère par octet, sans interprétation)
const balanceTexte = (octets) => { let s = ''; const o = octets || []; for (let i = 0; i < o.length; i += 1) s += String.fromCharCode(o[i] & 255); return s; };

/* ---------- découpe du flux en lignes ---------- */
function balanceDecouper(tampon, fin) {
  const re = { crlf: /\r\n/, cr: /\r/, lf: /\n/, etx: /\x03/ }[fin] || /\r\n|[\r\n\x03]/; const P = String(tampon || '').split(re); const reste = P.pop();
  return { lignes: P, reste };
}

/* ---------- lecture d'une ligne ---------- */
// « +001234.5 », « - 12,5 », « 4320 » → nombre ; null si ce n'en est pas un
function balanceNombre(txt) {
  const m = /^\s*([+-])?\s*(\d+)(?:[.,](\d+))?\s*$/.exec(String(txt === null || txt === undefined ? '' : txt)); if (!m) return null;
  const v = parseFloat(`${m[2]}.${m[3] || '0'}`); return Number.isFinite(v) ? (m[1] === '-' ? -v : v) : null;
}
const BALANCE_MOTS = { instable: ['US', 'D', 'DYN', 'MOTION', 'INSTABLE', 'UNSTABLE'], stable: ['ST', 'S', 'STABLE'], net: ['NT', 'N', 'NET'], brut: ['GS', 'G', 'B', 'BG', 'BRUT', 'GROSS'], tare: ['TR', 'TARE', 'PT'], surcharge: ['OL', 'OVER', 'SURCHARGE', 'OVERLOAD'] };
const balanceMots = (s) => String(s || '').toUpperCase().split(/[^A-Z?]+/).filter(Boolean);
function balanceDrapeaux(mots) {
  const a = (k) => mots.some((m) => BALANCE_MOTS[k].includes(m));
  return { stable: a('instable') || mots.includes('?') ? false : a('stable') ? true : null, brutOuNet: a('net') ? 'net' : a('brut') ? 'brut' : a('tare') ? 'tare' : '', surcharge: a('surcharge') };
}
// unités : « kg » et « lb » en toutes casses ; « g » et « t » en minuscules seulement (un G ou un T majuscule dit « brut » ou « tare »)
const BALANCE_NB_RE = /([+-])?[ ]*(\d+(?:[.,]\d+)?)(?:[ ]*(kg|KG|Kg|lbs?|LBS?|Lbs?|g|t)(?![A-Za-z]))?/g;
const balanceUnite = (u) => { const x = String(u || '').toLowerCase().replace(/^lbs$/, 'lb'); return balanceDans(BALANCE_UNITES, x) ? x : ''; };
// format général : le nombre suivi d'une unité, sinon le premier ; plusieurs nombres dans la ligne : lecture signalée « ambigu »
// (heure, n° de ticket, tare, séparateur de milliers : « Prendre » demande alors confirmation, le format « position » ou « expression » tranche)
function balanceLireGeneral(ligne) {
  const s = ligne.replace(/(^|\D),/g, '$1 ').replace(/,(?=\D|$)/g, ' '); // une virgule qui n'est pas entre deux chiffres sépare des champs
  const C = []; let m; BALANCE_NB_RE.lastIndex = 0;
  while ((m = BALANCE_NB_RE.exec(s))) { C.push({ signe: m[1] || '', txt: m[2], unite: balanceUnite(m[3]), i: m.index, n: m[0].length }); }
  const c = C.find((x) => x.unite) || C[0]; const reste = c ? `${s.slice(0, c.i)} ${s.slice(c.i + c.n)}` : s; const d = balanceDrapeaux(balanceMots(reste));
  if (!c) return { valeur: null, unite: '', ...d, raison: d.surcharge ? 'surcharge' : 'sans-nombre' };
  return { valeur: balanceNombre(`${c.signe}${c.txt}`), unite: c.unite, ...d, ...(C.length > 1 ? { ambigu: true } : {}) };
}
// « ST,GS,+001234.5kg » : état, brut ou net, poids
function balanceLireVirgules(ligne) {
  const P = ligne.split(','); if (P.length < 2) return { valeur: null, unite: '', stable: null, brutOuNet: '', raison: 'format' };
  const e = P[0].trim().toUpperCase(); const k = P.length >= 3 ? P[1].trim().toUpperCase() : ''; const d = balanceDrapeaux([k]); const m = /^\s*([+-]?\s*\d+(?:[.,]\d+)?)\s*([A-Za-z]{0,3})\s*$/.exec(P.slice(P.length >= 3 ? 2 : 1).join(','));
  const base = { unite: m ? balanceUnite(m[2]) : '', stable: e === 'ST' ? true : e === 'US' ? false : null, brutOuNet: d.brutOuNet };
  if (e === 'OL' || e === 'OVER') return { ...base, valeur: null, surcharge: true, raison: 'surcharge' };
  if (!m) return { ...base, valeur: null, raison: 'format' };
  return { ...base, valeur: balanceNombre(m[1]) };
}
// trame continue : <STX>, trois mots d'état, six chiffres de poids, six chiffres de tare
const BALANCE_CONTINU_FACTEURS = [100, 10, 1, 0.1, 0.01, 0.001, 0.0001, 0.00001];
function balanceLireContinu(ligne) {
  const i = ligne.lastIndexOf('\x02'); const s = i >= 0 ? ligne.slice(i + 1) : ligne; const vide = { valeur: null, unite: '', stable: null, brutOuNet: '', raison: 'format' };
  if (s.length < 9) return vide; const a = s.charCodeAt(0); const b = s.charCodeAt(1); const ch = s.slice(3, 9).replace(/ /g, '0'); if (!/^\d{6}$/.test(ch)) return vide;
  const base = { unite: b & 16 ? 'kg' : 'lb', stable: !(b & 8), brutOuNet: b & 1 ? 'net' : 'brut' };
  if (b & 4) return { ...base, valeur: null, surcharge: true, raison: 'surcharge' };
  const v = r3(parseInt(ch, 10) * BALANCE_CONTINU_FACTEURS[a & 7]); return { ...base, valeur: b & 2 ? -v : v };
}
// ligne à largeur fixe : [en-tête] signe, poids, unité — l'unité n'est écrite que si le poids est stable
function balanceLireSbi(ligne) {
  const m = /([+-])?\s*(\d+(?:[.,]\d+)?)\s*([A-Za-z]{1,3})?\s*$/.exec(ligne); const tete = (m ? ligne.slice(0, m.index) : ligne).trim().toUpperCase();
  const brutOuNet = /^N/.test(tete) ? 'net' : /^[GB]/.test(tete) ? 'brut' : /^T/.test(tete) ? 'tare' : '';
  if (!m) return { valeur: null, unite: '', stable: null, brutOuNet, ...(/^\s*[HL]\s*$/i.test(ligne) ? { surcharge: true, raison: 'surcharge' } : { raison: 'sans-nombre' }) };
  return { valeur: balanceNombre(`${m[1] || ''}${m[2]}`), unite: balanceUnite(m[3]), stable: !!m[3], brutOuNet };
}
// une ligne → { ligne, poids (kg) | null, stable (true, false, ou null : la trame ne le dit pas), brutOuNet, unite, valeur, raison? } ; null : ligne vide
function balanceLire(ligne, reglage) {
  const r = reglage || BALANCE_DEFAUT; const l = String(ligne || '').slice(0, BALANCE_LIGNE_MAX); if (!l.replace(/[\x00-\x20\x7f]/g, '')) return null;
  const net = l.replace(/[\x00-\x1f\x7f]/g, ' '); let x;
  if (r.format === 'virgules') x = balanceLireVirgules(net);
  else if (r.format === 'continu') x = balanceLireContinu(l);
  else if (r.format === 'sbi') x = balanceLireSbi(net);
  else {
    x = balanceLireGeneral(net);
    if (r.format === 'position') { const v = balanceNombre(net.substr(r.debut - 1, r.longueur)); x = { ...x, valeur: v, ambigu: undefined, raison: v === null ? 'sans-nombre' : undefined }; }
    if (r.format === 'expression') { const re = balanceExpression(r.expression); const m = re ? re.exec(net) : null; const v = m ? balanceNombre(m[1] !== undefined ? m[1] : m[0]) : null; x = { ...x, valeur: v, ambigu: undefined, raison: v === null ? 'sans-nombre' : undefined }; }
  }
  const unite = x.unite || r.unite || 'kg'; const f = (BALANCE_UNITES.find((u) => u[0] === unite) || BALANCE_UNITES[0])[1];
  let poids = x.valeur === null || x.valeur === undefined ? null : x.valeur * f * (r.coef || 1);
  if (poids !== null) { poids = r.arrondi > 0 ? Math.round(poids / r.arrondi) * r.arrondi : poids; poids = r3(poids); if (Object.is(poids, -0)) poids = 0; }
  const o = { ligne: l, poids, stable: x.stable === undefined ? null : x.stable, brutOuNet: x.brutOuNet || '', unite, valeur: x.valeur === undefined ? null : x.valeur };
  if (x.surcharge) o.surcharge = true; if (x.ambigu) o.ambigu = true; if (poids === null) o.raison = x.raison || 'sans-nombre';
  return o;
}

/* ---------- flux : lignes reçues, dernière lecture, lectures égales de suite ---------- */
const balanceEtatNeuf = () => ({ tampon: '', journal: [], lecture: null, egales: 0, t: 0, octets: 0, lignes: 0 });
// texte reçu à l'instant t (ms) → nouvel état (l'ancien n'est pas modifié)
function balanceRecevoir(etat, texte, t, reglage) {
  const r = reglage || BALANCE_DEFAUT; const e = { ...(etat || balanceEtatNeuf()) }; const d = balanceDecouper(`${e.tampon}${texte || ''}`, r.fin); let L = d.lignes; e.tampon = d.reste; e.octets += String(texte || '').length;
  // aucune fin de ligne reconnue : le tampon est lu tel quel plutôt que gardé sans fin (la fin de ligne est sans doute à régler)
  if (e.tampon.length > BALANCE_TAMPON_MAX) { L = [...L, e.tampon]; e.tampon = ''; }
  let journal = e.journal;
  L.forEach((l) => { const lec = balanceLire(l, r); if (!lec) return;
    e.lignes += 1; e.t = t; e.egales = lec.poids !== null && e.lecture && e.lecture.poids === lec.poids ? e.egales + 1 : lec.poids !== null ? 1 : 0; e.lecture = lec;
    journal = [...journal, { t, ligne: lec.ligne, lecture: lec }].slice(-BALANCE_JOURNAL_MAX); });
  e.journal = journal; return e;
}
// ce qui s'affiche à l'instant t : { etat: attente | muette | surcharge | illisible | poids, poids, stable, brutOuNet, negatif, horsPortee, ambigu }
function balanceVue(etat, t, reglage) {
  const r = reglage || BALANCE_DEFAUT; const e = etat || balanceEtatNeuf(); const l = e.lecture;
  if (!l) return { etat: 'attente', poids: null, stable: false };
  if (r.muetMs > 0 && t - e.t > r.muetMs) return { etat: 'muette', poids: null, stable: false, depuis: t - e.t };
  if (l.poids === null) return { etat: l.surcharge ? 'surcharge' : 'illisible', poids: null, stable: false, ligne: l.ligne };
  const stable = l.stable !== null ? l.stable : e.egales >= r.stableN;
  return { etat: 'poids', poids: l.poids, stable, parDrapeau: l.stable !== null, brutOuNet: l.brutOuNet, negatif: l.poids < 0, horsPortee: l.poids < r.porteeMin || (r.porteeMax > 0 && l.poids > r.porteeMax), ...(l.ambigu ? { ambigu: true } : {}) };
}
const BALANCE_ETATS = { attente: 'en attente d’une première trame', muette: 'balance muette', surcharge: 'surcharge', illisible: 'trame reçue, aucun poids compris' };
// phrase du bandeau (le poids lui-même est écrit par l'interface, dans la langue)
const balanceVueTexte = (v) => (v.etat === 'poids' ? (v.stable ? 'stable' : 'instable') : BALANCE_ETATS[v.etat] || '');

/* ---------- « Prendre » : jamais d'office, jamais une valeur inventée ---------- */
// cible : 'brut' | 'tare' ; sans choix, le poids brut d'abord, puis la tare quand le brut est rempli
const balanceCible = (f, choix) => (choix === 'brut' || choix === 'tare' ? choix : hasNum((f || {}).brutKg) ? 'tare' : 'brut');
// → fail (rien à prendre) ou okr({ poids, cible, confirmer: [raisons] }) : une raison = « Prendre » demande confirmation
function balancePrendre(vue, f, choix) {
  const v = vue || {}; const cible = balanceCible(f, choix);
  if (v.etat !== 'poids' || !Number.isFinite(v.poids)) return fail(v.etat === 'muette' ? 'La balance n’envoie plus rien : rien à prendre. Saisissez le poids à la main.' : v.etat === 'surcharge' ? 'La balance annonce une surcharge : rien à prendre.' : 'Aucun poids lu sur la balance : rien à prendre. Saisissez le poids à la main.');
  const C = [];
  if (!v.stable) C.push('Le poids n’est pas stable.');
  if (v.negatif) C.push('Le poids est négatif.');
  else if (v.horsPortee) C.push('Le poids est hors de la portée réglée pour cette balance.');
  if (v.brutOuNet === 'net' && cible === 'brut') C.push('L’indicateur annonce un poids net : une tare est en mémoire sur l’indicateur.');
  if (v.ambigu) C.push('La ligne reçue contient plusieurs nombres : vérifiez celui qui est lu.');
  return okr({ poids: v.poids, cible, confirmer: C });
}
// ce que « Prendre » change dans le formulaire de pesée : la valeur (texte lisible par le moteur) et la trace
const balancePrise = (f, poids, cible) => ({ [cible === 'tare' ? 'tareKg' : 'brutKg']: String(poids), lu: { ...peseeLuNorm((f || {}).lu), [cible === 'tare' ? 'tare' : 'brut']: true } });

/* ---------- trace d'une pesée : poids repris de la balance et non tapé ---------- */
const peseeLuNorm = (lu) => { const o = {}; if (lu && typeof lu === 'object') { if (lu.brut === true) o.brut = true; if (lu.tare === true) o.tare = true; } return o; };
// valeur retapée à la main : la trace de ce poids tombe
const peseeLuSans = (lu, cle) => { const o = peseeLuNorm(lu); delete o[cle]; return o; };
// trace à garder à l'enregistrement : f.lu (formulaire) ou, sans lui, celle d'avant ; jamais pour un poids absent ni changé depuis
function peseeLuGarde(f, pesee, old) {
  const av = peseeLuNorm(old && old.pesee && old.pesee.lu); const dit = f && f.lu !== undefined; const src = dit ? peseeLuNorm(f.lu) : av; const o = {};
  [['brut', 'brutKg'], ['tare', 'tareKg']].forEach(([k, c]) => { if (!src[k] || !hasNum(pesee[c])) return; if (!dit && num(pesee[c]) !== num(old.pesee[c])) return; o[k] = true; });
  return o;
}
const peseeLuTexte = (p) => { const l = peseeLuNorm(p && p.lu); return l.brut && l.tare ? 'poids brut et tare lus sur la balance' : l.brut ? 'poids brut lu sur la balance' : l.tare ? 'tare lue sur la balance' : ''; };

/* ---------- guide, étape de la visite, recherche des réglages ---------- */
GUIDES.splice(Math.max(0, GUIDES.findIndex((g) => g.id === 'pesees-suite') + 1), 0, { id: 'balance-reliee', theme: 'vendange', modules: ['pressoir'], titre: 'Relier la balance', resume: 'Lire le poids de la balance dans le formulaire de pesée, sans le retaper.', mots: 'balance bascule pont-bascule indicateur pesage port série USB RS232 Bluetooth câble poids direct lecture prendre tare stable trame',
  etapes: [
    { titre: 'Ce qu’il faut', texte: 'Un ordinateur avec Chrome ou Edge, et la balance reliée par un câble série, un adaptateur USB ou une liaison Bluetooth série. Sur Firefox, Safari, un iPhone ou un iPad, la lecture directe n’existe pas : le poids se saisit à la main, comme avant.', module: 'pressoir', sub: 'reglages', cible: '[data-balance-reglages]' },
    { titre: 'Choisir le port et essayer', texte: 'Vendanges › ⚙ Réglages › « ⚖ Balance reliée » : « Choisir le port… », puis « ▶ Essayer ». L’écran d’essai montre chaque ligne reçue, en texte et en hexadécimal, le poids compris et s’il est stable. Rien ne s’affiche : essayez une autre vitesse ou une autre fin de ligne.', module: 'pressoir', sub: 'reglages', cible: '[data-balance-essayer] || [data-balance-reglages]' },
    { titre: 'Régler le format', texte: 'Le format « Général » lit le nombre de la ligne et son unité. Si le poids compris n’est pas le bon, choisissez un autre format, ou donnez la position du nombre. Une balance qui ne parle que sur demande reçoit la « commande de demande du poids ». « Enregistrer ce réglage » le garde sur cet appareil.', module: 'pressoir', sub: 'reglages', cible: '[data-balance-format] || [data-balance-reglages]' },
    { titre: 'Prendre le poids pendant la pesée', texte: 'Dans « ＋ Nouvelle pesée », le bandeau montre le poids en direct. « ⤓ Prendre » le reporte dans le poids brut, puis dans la tare ; rien n’est jamais reporté d’office, et la valeur reste modifiable. Un poids instable, négatif ou hors de la portée demande une confirmation.', module: 'pressoir', sub: 'pesees', cible: '[data-nouvelle-pesee]' },
    { titre: 'Ce qui est gardé', texte: 'La pesée garde seulement la mention « poids lu sur la balance », visible au registre des pesées ; elle tombe si le poids est retapé. Œnotrack n’étalonne rien : la balance et son indicateur font foi. Rien ne sort de l’appareil.', module: 'pressoir', sub: 'pesees', cible: '[data-pesee-lu] || [data-nouvelle-pesee]' },
  ] });
(() => { const c = VISITE_CHAPITRES.find((x) => x.id === 'pressoir'); if (!c) return; const i = c.etapes.findIndex((e) => e.titre === 'Peser à la suite');
  c.etapes.splice(i < 0 ? c.etapes.length : i + 1, 0, { cible: '[data-balance-reglages]', titre: 'Balance reliée', texte: 'Avec Chrome ou Edge, la balance se relie par un câble série, USB ou Bluetooth : l’écran d’essai montre ce qu’elle envoie, et le formulaire de pesée affiche le poids en direct, à reporter par « ⤓ Prendre ».', sub: 'reglages' }); })();
RECHERCHE_REGLAGES.push({ r: 'reglages-pressoir', l: 'Balance reliée', m: 'balance bascule pont-bascule indicateur pesage port série USB Bluetooth poids direct lecture', c: '[data-balance-reglages]' });
