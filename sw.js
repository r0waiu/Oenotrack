// Œnotrack — service worker : l'application s'ouvre même sans réseau (cave, vignes)
// 0.58.0-alpha.2 : mise à jour silencieuse au démarrage — une nouvelle version se télécharge en arrière-plan et attend : elle ne prend
// jamais le contrôle en pleine session ; la page la fait appliquer au démarrage suivant (message SKIP_WAITING, un seul rechargement,
// 68j-installation.jsx). L'ancienne copie hors ligne reste tant que la nouvelle n'est pas complète : installation ratée = annulée,
// anciens caches effacés seulement à l'activation d'une version complète.
const VERSION = 'oenotrack-0.101.0-alpha.1-75a1cb0c';
const COEUR = ['./', './index.html', './manifest.webmanifest', './favicon.ico', './favicon.svg', './safari-pinned-tab.svg', './icone-192.png', './icone-512.png', './icone-maskable-512.png', './apple-touch-icon.png'];
// 0.58.0-alpha.2 : pages fixes (informations légales) gardées sous leur propre adresse, jamais sous celle de l'application
const PAGES = ["./mentions-legales.html", "./confidentialite.html", "./cgu.html", "./licence.html"];
// 0.38.0-alpha.1 : bibliothèques et polices servies par le site (vendor/) : mises en cache dès l'installation ; aucun CDN
// 0.38.0-alpha.3 : seules les polices de la charte par défaut sont mises en cache à l'installation (les autres le sont à leur premier
// usage, et gardées d'une version à l'autre) : environ 1,5 Mo de moins à télécharger
const VENDOR = ["./vendor/pdf-lib.min.js", "./vendor/pdfjs/build/pdf.min.mjs", "./vendor/pdfjs/build/pdf.worker.min.mjs", "./vendor/pdfjs/wasm/jbig2.wasm", "./vendor/pdfjs/wasm/openjpeg.wasm", "./vendor/pdfjs/wasm/qcms_bg.wasm", "./vendor/pdfjs/wasm/quickjs-eval.wasm", "./vendor/polices/barlow-latin-400-normal.woff2", "./vendor/polices/barlow-latin-500-normal.woff2", "./vendor/polices/barlow-latin-600-normal.woff2", "./vendor/polices/barlow-latin-ext-400-normal.woff2", "./vendor/polices/barlow-latin-ext-500-normal.woff2", "./vendor/polices/barlow-latin-ext-600-normal.woff2", "./vendor/polices/inter-latin-400-normal.woff2", "./vendor/polices/inter-latin-500-normal.woff2", "./vendor/polices/inter-latin-600-normal.woff2", "./vendor/polices/inter-latin-700-normal.woff2", "./vendor/polices/inter-latin-ext-400-normal.woff2", "./vendor/polices/inter-latin-ext-500-normal.woff2", "./vendor/polices/inter-latin-ext-600-normal.woff2", "./vendor/polices/inter-latin-ext-700-normal.woff2", "./vendor/polices/playfair-display-latin-600-normal.woff2", "./vendor/polices/playfair-display-latin-700-normal.woff2", "./vendor/polices/playfair-display-latin-ext-600-normal.woff2", "./vendor/polices/playfair-display-latin-ext-700-normal.woff2", "./vendor/polices/polices.css", "./vendor/react-dom.production.min.js", "./vendor/react.production.min.js", "./vendor/xlsx.full.min.js"];
const LIBS = VENDOR;
// le cœur doit être complet (sinon l'installation échoue et l'ancienne version reste) ; bibliothèques et pages fixes : au mieux
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(COEUR).then(() => Promise.all([...LIBS, ...PAGES].map((u) => c.add(u).catch(() => null))))).catch((err) => caches.delete(VERSION).then(() => { throw err; }))); });
// appliquée seulement à la demande de la page, au démarrage, quand elle est seule ouverte (aucun autre onglet en pleine session)
self.addEventListener('message', (e) => { if (!e.data || e.data.type !== 'SKIP_WAITING') return; e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((L) => (L.length <= 1 ? self.skipWaiting() : null))); });
// polices déjà utilisées (autre charte) reprises de l'ancienne version avant son effacement : elles restent disponibles hors ligne
const reprendre = (k) => Promise.all([caches.open(k), caches.open(VERSION)]).then(([a, n]) => a.keys().then((rs) => Promise.all(rs.filter((r) => /\/vendor\/polices\/[^/]+\.woff2$/.test(new URL(r.url).pathname)).map((r) => n.match(r).then((x) => x || a.match(r).then((rep) => rep && n.put(r, rep))))))).catch(() => null);
const complete = () => caches.open(VERSION).then((c) => c.match('./index.html')).then((x) => !!x).catch(() => false);
self.addEventListener('activate', (e) => { e.waitUntil(complete().then((ok) => (ok ? caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('oenotrack-') && k !== VERSION).map((k) => reprendre(k).then(() => caches.delete(k))))) : null)).then(() => self.clients.claim())); });
const garder = (r, rep) => { if (rep && (rep.ok || rep.type === 'opaque')) { const cp = rep.clone(); caches.open(VERSION).then((c) => c.put(r, cp)).catch(() => null); } return rep; };
const PAGE_APP = /\/(index\.html)?$/;
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    const app = PAGE_APP.test(u.pathname);
    if (app || r.mode === 'navigate' || u.pathname.endsWith('config.json')) { // les pages et config.json : le réseau d'abord
      // 0.58.0-alpha.2 : seule l'application est gardée sous ./index.html ; une page fixe garde sa propre adresse
      const cle = app ? './index.html' : r;
      e.respondWith(fetch(r).then((rep) => garder(cle, rep)).catch(() => caches.match(cle, app ? undefined : { ignoreSearch: true }).then((x) => x || (app ? caches.match('./') : null)).then((x) => x || Response.error()))); return;
    }
    e.respondWith(caches.match(r).then((x) => x || fetch(r).then((rep) => garder(r, rep)))); return;
  }
  // Google Drive, OneDrive, Dropbox, services d'IA : jamais interceptés
});
