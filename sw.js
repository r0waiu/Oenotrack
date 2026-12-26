// Œnotrack — service worker : l'application s'ouvre même sans réseau (cave, vignes)
// Modèle rempli par tools/paquet-web.py (valeurs __…__) → sw.js du site. Essais : test/t38.mjs, t73.mjs, t119.mjs, t301.mjs.
// 0.58.0-alpha.2 : mise à jour silencieuse au démarrage — une nouvelle version se télécharge en arrière-plan et attend : elle ne prend
// jamais le contrôle en pleine session ; la page la fait appliquer au démarrage suivant (message SKIP_WAITING, un seul rechargement,
// 68j-installation.jsx). L'ancienne copie hors ligne reste tant que la nouvelle n'est pas complète : installation ratée = annulée,
// anciens caches effacés seulement à l'activation d'une version complète.
// 0.203.0-alpha.1 (audit L8-01, L8-05, L8-06) :
// - l'application est toujours servie depuis sa copie, tout de suite, quel que soit le réseau ; la nouvelle version arrive par sw.js ;
// - la copie de l'application n'est écrite qu'ici, à l'installation, après contrôle (marque du site et empreinte SHA-256 de la page) :
//   une page d'erreur, un 404 ou la page de quelqu'un d'autre à la même adresse ne la remplace jamais ;
// - la page est prise une seule fois : celle que le navigateur vient de recevoir est reprise de son cache quand l'empreinte correspond.
const VERSION = 'oenotrack-0.203.0-alpha.1-0ca50876';
// page de l'application : une seule adresse demandée (« ./ »), une seule copie (« ./index.html »)
const PAGE_ADRESSE = './';
const PAGE_CLE = './index.html';
const PAGE_EMPREINTE = 'AXF6QEg0EGnugDwG9fRXQwHvI7zRFphsuBxb60DFwBQ='; // SHA-256 (base64) des octets entre les deux repères
const PAGE_MARQUE = '<meta name="oenotrack-bibliotheques"';
const PAGE_DEBUT = '<!--oenotrack:debut-->';
const PAGE_FIN = '<!--oenotrack:fin-->';
const COEUR = ["./manifest.webmanifest", "./favicon.ico", "./favicon.svg", "./safari-pinned-tab.svg", "./icone-192.png", "./icone-512.png", "./icone-maskable-512.png", "./apple-touch-icon.png"];
// 0.58.0-alpha.2 : pages fixes (informations légales) gardées sous leur propre adresse, jamais sous celle de l'application
const PAGES = ["./mentions-legales.html", "./confidentialite.html", "./cgu.html", "./licence.html"];
// 0.38.0-alpha.1 : bibliothèques et polices servies par le site (vendor/) : mises en cache dès l'installation ; aucun CDN
// 0.38.0-alpha.3 : seules les polices de la charte par défaut sont mises en cache à l'installation (les autres le sont à leur premier
// usage, et gardées d'une version à l'autre). 0.203.0-alpha.1 : chaque fichier avec son empreinte ; LIBS_COEUR : sans eux rien ne s'ouvre
const LIBS_COEUR = [["./vendor/react.production.min.js", "sha256-2Unxw2h67a3O2shSYYZfKbF80nOZfn9rK/xTsvnUxN0="], ["./vendor/react-dom.production.min.js", "sha256-NfT5dPSyvNRNpzljNH+JUuNB+DkJ5EmCJ9Tia5j2bw0="]];
const LIBS = [["./vendor/pdf-lib.min.js", "sha256-D5pcrQeUHwgmWGyU4InYm5GMRuXBfPLVo8b2ZuO8aU8="], ["./vendor/pdfjs/build/pdf.min.mjs", "sha256-4L44Y8I8ivIwWxZUj+vVjn+IdKRgJTMX13cc3bwcD20="], ["./vendor/pdfjs/build/pdf.worker.min.mjs", "sha256-BhP0FJDdaqzu16k/u9OMhebWqmBHS2WIxudwnPvhjLM="], ["./vendor/pdfjs/wasm/jbig2.wasm", "sha256-5r7mdySntUNv6BYmOONwjPyNUrY0LbaaSXFeMP8nz9w="], ["./vendor/pdfjs/wasm/openjpeg.wasm", "sha256-AEoOYtuTC6n/KiIhL0VU0LtXoGNagofK9w+YEXzuFLo="], ["./vendor/pdfjs/wasm/qcms_bg.wasm", "sha256-Zj2GEm1fX8scYUkPlDU+KoN1ZguMVJirPrq1o0sIgA4="], ["./vendor/pdfjs/wasm/quickjs-eval.wasm", "sha256-e8rMnyLKz36bI4ZtKm0WOWk9QMfxROQbfGntN7qcvo8="], ["./vendor/polices/barlow-latin-400-normal.woff2", "sha256-sKitN6xF9fsiztRhV223LkTilRB6rXqcinpLrXKP0Ds="], ["./vendor/polices/barlow-latin-500-normal.woff2", "sha256-zXWd+O+e/Jj+4UMHtOtbon8Isfjy860ockMuJciZB6g="], ["./vendor/polices/barlow-latin-600-normal.woff2", "sha256-S1Ld1INrWS3w5IMrgoaVaIPNxlGwFRJr3RjxhLf5DMM="], ["./vendor/polices/barlow-latin-ext-400-normal.woff2", "sha256-EiskvCqQsKvhifUil2i/LpumQTJP4kWbSIUAeWJZNPE="], ["./vendor/polices/barlow-latin-ext-500-normal.woff2", "sha256-P6zfZrYHeMfmRpMBO+d5nmaGskiNrWVSW0A24hGrA+A="], ["./vendor/polices/barlow-latin-ext-600-normal.woff2", "sha256-t/CZxCGWi1g3NLxjHmcGv/j8I5CBEqIZ9fDjf1mwOzI="], ["./vendor/polices/inter-latin-400-normal.woff2", "sha256-iQmQSrbIcuuZQJNIKoiijsos2VkS17b+zXIQOw3Aftw="], ["./vendor/polices/inter-latin-500-normal.woff2", "sha256-83efHvzMS9zfnAoCq5W/a9CS7QnEjAjO3HJYie3R0Z8="], ["./vendor/polices/inter-latin-600-normal.woff2", "sha256-+aBuec06KiCVHA8OKPZt0ObT/ac5EdZAohJcj8t48ho="], ["./vendor/polices/inter-latin-700-normal.woff2", "sha256-b1ZAn9PWS7hffQcLziB0nbLWa21jzsWGzCLRx2G+JJE="], ["./vendor/polices/inter-latin-ext-400-normal.woff2", "sha256-Z0Sn9QnrxqsiCmzU6nfomK3wFPA9iNzaXUXYqf7vtOk="], ["./vendor/polices/inter-latin-ext-500-normal.woff2", "sha256-LG+8QtMVUovrBsEJbfRUh79BhsS3i4ER0SyclR+KzKI="], ["./vendor/polices/inter-latin-ext-600-normal.woff2", "sha256-5L32ewzRXKnhhFCSdb6V25QhldPMKxf2oEUvKt910L8="], ["./vendor/polices/inter-latin-ext-700-normal.woff2", "sha256-FD+VBPE3cBKqPjnJDENU70KcsElLmsDhQ38ageVBIjY="], ["./vendor/polices/playfair-display-latin-600-normal.woff2", "sha256-XSKGlBprAqKTh++pSAmgZPiRdZjq+me5OCYc8Tu4h80="], ["./vendor/polices/playfair-display-latin-700-normal.woff2", "sha256-KEU4UuoWXEe1qUG+AOQYQC4UBwAu2HUH8GKh4xYyj+Y="], ["./vendor/polices/playfair-display-latin-ext-600-normal.woff2", "sha256-z5aFYjdezu2Dtm8rVEWqTs3E1TAN6Ukw2gZDOHepdaE="], ["./vendor/polices/playfair-display-latin-ext-700-normal.woff2", "sha256-7bn12HmzDGF2mLzCiGksM51aCiRkpUdvAAJRleXK0WY="], ["./vendor/polices/polices.css", "sha256-Fg6sSDPIETPpAwGKrjzQOrmQjEAnBFAkKTdbvTCvzaY="], ["./vendor/xlsx.full.min.js", "sha256-yVBhl8r4CaB1tt7h2g02+xnacVj/6KiOewyWxdhiPJk="]];
const DELAI_RESEAU_MS = 3000; // réglages du site et pages fixes : le réseau d'abord, mais jamais plus de 3 secondes si une copie existe

/* ---------- contrôle de ce qui est mis en cache ---------- */
const typeDe = (rep) => String((rep && rep.headers && rep.headers.get('content-type')) || '').toLowerCase();
const estHtml = (rep) => /^text\/html/.test(typeDe(rep));
const saine = (rep) => !!rep && rep.ok && rep.status === 200 && rep.type !== 'opaque';
// réponse rangée telle quelle, mais sans trace de redirection (une réponse redirigée ne peut pas servir à ouvrir une page)
const copieDe = (rep, corps) => { const h = new Headers(rep.headers); ['content-encoding', 'content-length', 'transfer-encoding'].forEach((k) => h.delete(k)); return new Response(corps, { status: 200, headers: h }); };
// place d'un texte simple dans des octets (sans décoder les 20 Mo de la page) ; aLaFin : la dernière
function place(u, texte, aLaFin) {
  const m = new TextEncoder().encode(texte); const n = u.length - m.length;
  const ici = (i) => { for (let k = 0; k < m.length; k += 1) if (u[i + k] !== m[k]) return false; return true; };
  if (aLaFin) { for (let i = u.lastIndexOf(m[0], n); i >= 0; i = i ? u.lastIndexOf(m[0], i - 1) : -1) if (ici(i)) return i; return -1; }
  for (let i = u.indexOf(m[0]); i >= 0 && i <= n; i = u.indexOf(m[0], i + 1)) if (ici(i)) return i;
  return -1;
}
async function pageEstOenotrack(corps) {
  const u = new Uint8Array(corps); const a = place(u, PAGE_DEBUT); const b = place(u, PAGE_FIN, true); if (a < 0 || b <= a) return false;
  if (place(u.subarray(0, a), PAGE_MARQUE) < 0) return false;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', u.subarray(a + PAGE_DEBUT.length, b)));
  return btoa(String.fromCharCode(...h)) === PAGE_EMPREINTE;
}
// page de cette version : d'abord celle que le navigateur a déjà (aucun nouveau téléchargement), sinon le réseau ; refusée = installation annulée
async function prendrePage() {
  for (const cache of ['force-cache', 'no-cache']) {
    try { const rep = await fetch(PAGE_ADRESSE, { cache }); if (saine(rep) && estHtml(rep)) { const corps = await rep.arrayBuffer(); if (await pageEstOenotrack(corps)) return copieDe(rep, corps); } } catch (e) { /* essai suivant */ }
  }
  throw new Error('page de l’application absente ou différente de celle de cette version');
}
// fichier du site : jamais une page à la place d'une image ou d'un script ; empreinte contrôlée par le navigateur quand elle est connue
async function prendre(adresse, empreinte) {
  const o = empreinte ? { integrity: empreinte } : {}; let err = null;
  for (const cache of empreinte ? ['default', 'reload'] : ['no-cache']) {
    try { const rep = await fetch(adresse, { ...o, cache }); if (!saine(rep) || estHtml(rep)) throw new Error(`fichier refusé : ${adresse}`); return copieDe(rep, await rep.arrayBuffer()); } catch (e) { err = e; }
  }
  throw err;
}
// page fixe : écrite par tools/pages-statiques.mjs
async function prendreFixe(adresse) {
  const rep = await fetch(adresse, { cache: 'no-cache' }); const corps = await rep.arrayBuffer();
  if (!fixeEstBonne(rep, corps)) throw new Error(`page refusée : ${adresse}`); return copieDe(rep, corps);
}
const fixeEstBonne = (rep, corps) => saine(rep) && estHtml(rep) && place(new Uint8Array(corps), '<main data-page="') >= 0;

/* ---------- installation : le cœur doit être complet et contrôlé (sinon elle échoue et l'ancienne version reste) ---------- */
self.addEventListener('install', (e) => { e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  try {
    await Promise.all([prendrePage().then((r) => c.put(PAGE_CLE, r)), ...COEUR.map((u) => prendre(u).then((r) => c.put(u, r))), ...LIBS_COEUR.map(([u, h]) => prendre(u, h).then((r) => c.put(u, r)))]);
  } catch (err) { await caches.delete(VERSION); throw err; }
  // autres bibliothèques, polices et pages fixes : au mieux
  await Promise.all([...LIBS.map(([u, h]) => prendre(u, h).then((r) => c.put(u, r)).catch(() => null)), ...PAGES.map((u) => prendreFixe(u).then((r) => c.put(u, r)).catch(() => null))]);
})()); });
// appliquée seulement à la demande de la page, au démarrage, quand elle est seule ouverte (aucun autre onglet en pleine session)
self.addEventListener('message', (e) => { if (!e.data || e.data.type !== 'SKIP_WAITING') return; e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((L) => (L.length <= 1 ? self.skipWaiting() : null))); });
// polices déjà utilisées (autre charte) reprises de l'ancienne version avant son effacement : elles restent disponibles hors ligne
const reprendre = (k) => Promise.all([caches.open(k), caches.open(VERSION)]).then(([a, n]) => a.keys().then((rs) => Promise.all(rs.filter((r) => /\/vendor\/polices\/[^/]+\.woff2$/.test(new URL(r.url).pathname)).map((r) => n.match(r).then((x) => x || a.match(r).then((rep) => rep && !estHtml(rep) && n.put(r, rep))))))).catch(() => null);
const complete = () => caches.open(VERSION).then((c) => c.match(PAGE_CLE)).then((x) => !!x).catch(() => false);
self.addEventListener('activate', (e) => { e.waitUntil(complete().then((ok) => (ok ? caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('oenotrack-') && k !== VERSION).map((k) => reprendre(k).then(() => caches.delete(k))))) : null)).then(() => self.clients.claim())); });

/* ---------- réponses ---------- */
const RACINE = new URL('./', self.location.href).pathname;
const ranger = (cle, rep) => caches.open(VERSION).then((c) => c.put(cle, rep)).catch(() => null);
const copie = (cle, o) => caches.open(VERSION).then((c) => c.match(cle, o)).then((x) => x || caches.match(cle, o)).catch(() => undefined);
// le réseau d'abord, au plus DELAI_RESEAU_MS quand une copie existe ; seule une bonne réponse remplace la copie, une mauvaise laisse la copie servir
function reseauPuisCopie(r, cle, bonne) {
  const net = fetch(r).then(async (rep) => {
    if (rep.type === 'opaqueredirect') return { rep, bon: true };
    const corps = await rep.clone().arrayBuffer(); const bon = bonne(rep, corps); if (bon) await ranger(cle, copieDe(rep, corps)); return { rep, bon };
  });
  // pas de waitUntil : une demande restée sans réponse garderait ce service worker occupé et retarderait l'activation de la nouvelle version
  const secours = (rep) => copie(cle, { ignoreSearch: true }).then((x) => x || rep || Response.error());
  return Promise.race([net.then((x) => (x.bon ? x.rep : secours(x.rep)), () => secours(null)),
    new Promise((res) => { setTimeout(res, DELAI_RESEAU_MS); }).then(() => copie(cle, { ignoreSearch: true })).then((x) => x || net.then((y) => y.rep, () => Response.error()))]);
}
const configEstBonne = (rep, corps) => { if (!saine(rep) || estHtml(rep)) return false; try { const j = JSON.parse(new TextDecoder().decode(corps)); return !!j && typeof j === 'object'; } catch (e) { return false; } };
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(RACINE)) return; // Google Drive, OneDrive, Dropbox, services d'IA : jamais interceptés
  const ch = u.pathname.slice(RACINE.length); if (/^api\//.test(ch) || /^sw\.js$|\.zip$/.test(ch)) return;
  // l'application : sa copie tout de suite, jamais le réseau d'abord (la nouvelle version arrive derrière et attend le démarrage suivant)
  if (ch === '' || ch === 'index.html') { e.respondWith(copie(PAGE_CLE).then((x) => x || fetch(r))); return; }
  if (/(^|\/)config\.json$/.test(ch)) { e.respondWith(reseauPuisCopie(r, './config.json', configEstBonne)); return; }
  // page fixe, avec ou sans « .html » (certains hébergeurs le retirent de l'adresse)
  const fixe = PAGES.find((p) => p === `./${ch}` || p === `./${ch}.html`); if (fixe) { e.respondWith(reseauPuisCopie(r, fixe, fixeEstBonne)); return; }
  if (r.mode === 'navigate') return;
  // autres fichiers (vendor/, icônes) : la copie d'abord ; rangés à leur premier usage, jamais une page à la place d'un fichier
  e.respondWith(copie(r).then((x) => x || fetch(r).then((rep) => { if (saine(rep) && !estHtml(rep)) ranger(r, rep.clone()); return rep; })));
});
