/* ============ APPLICATION INSTALLABLE (0.17.0-alpha.1 ; 0.58.0-alpha.2 : mise à jour silencieuse au démarrage) ============
   Œnotrack en ligne (paquet « oenotrack-web ») s'installe comme une application, sans passer par un magasin d'applications :
   Chrome sur Android (menu ⋮ › « Installer l'application »), Chrome ou Edge sur ordinateur, Safari sur iPhone (« Sur l'écran d'accueil »).
   Le paquet fournit manifest.webmanifest, les icônes et sw.js (l'application s'ouvre même sans réseau). Dans claude.ai, la page est
   affichée dans un cadre : l'installation se fait depuis Œnotrack en ligne. */
let _installEvt = null; const INSTALL_ABONNES = new Set();
const installMaj = () => INSTALL_ABONNES.forEach((f) => { try { f(); } catch (e) { /* ignoré */ } });
try {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); _installEvt = e; installMaj(); });
  window.addEventListener('appinstalled', () => { _installEvt = null; installMaj(); });
} catch (e) { /* environnement sans fenêtre */ }
// service worker : seulement pour Œnotrack en ligne (page principale, avec son manifeste)
// 0.58.0-alpha.2 : mise à jour silencieuse au démarrage (choix validé) — une nouvelle version se télécharge en arrière-plan (au démarrage et
// toutes les 6 h : SW_VERIF_MS) et attend ; elle n'est appliquée qu'au démarrage suivant, avant toute saisie (page qui vient de s'ouvrir,
// aucun geste, aucune fiche ouverte) : message SKIP_WAITING puis un seul rechargement (garde anti-boucle SW_GARDE en sessionStorage), sans
// message à l'utilisateur. Un geste pendant ce temps (clic, touche) la remet au démarrage suivant.
const SW_GARDE = 'oenotrack-sw-maj'; const SW_VERIF_MS = 6 * 3600 * 1000; const SW_DEMARRAGE_MS = 20000;
let _swGeste = false;
try { ['pointerdown', 'keydown', 'input'].forEach((t) => window.addEventListener(t, () => { _swGeste = true; }, { capture: true, passive: true })); } catch (e) { /* environnement sans fenêtre */ }
const swDemarrage = () => { try { return !_swGeste && !document.querySelector('[role="dialog"], .overlay') && (typeof performance === 'undefined' || performance.now() < SW_DEMARRAGE_MS); } catch (e) { return false; } };
function swAppliquerAuDemarrage(reg) {
  try {
    const w = reg && reg.waiting; if (!w || !navigator.serviceWorker.controller || !swDemarrage()) return false;
    let g = null; try { g = JSON.parse(sessionStorage.getItem(SW_GARDE) || 'null'); } catch (e) { g = null; }
    if (g && Date.now() - num(g.le) < 10 * 60000) return false; // déjà tenté dans cet onglet : pas de boucle de rechargements
    try { sessionStorage.setItem(SW_GARDE, JSON.stringify({ le: Date.now() })); } catch (e) { return false; } // sans garde possible : au prochain démarrage
    let fait = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (fait) return; fait = true; try { window.location.reload(); } catch (e) { /* ignoré */ } });
    w.postMessage({ type: 'SKIP_WAITING' }); return true;
  } catch (e) { return false; }
}
(function enregistrerSW() {
  try {
    if (!('serviceWorker' in navigator) || window.self !== window.top || !document.querySelector('link[rel="manifest"]')) return;
    if (!(location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) return;
    const go = () => navigator.serviceWorker.register('sw.js').then((reg) => {
      if (!reg) return;
      swAppliquerAuDemarrage(reg);
      setInterval(() => { reg.update().catch(() => null); }, SW_VERIF_MS);
    }).catch(() => null);
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  } catch (e) { /* ignoré */ }
})();
const estInstallee = () => { try { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; } catch (e) { return false; } };
const dansUnCadre = () => { try { return window.self !== window.top; } catch (e) { return true; } };
function useInstallation() {
  const [, maj] = useState(0);
  useEffect(() => { const f = () => maj((x) => x + 1); INSTALL_ABONNES.add(f); return () => { INSTALL_ABONNES.delete(f); }; }, []);
  const installer = async () => { const e = _installEvt; if (!e) return null; try { e.prompt(); const r = await e.userChoice; _installEvt = null; installMaj(); return r && r.outcome; } catch (er) { return null; } };
  return { peut: !!_installEvt, installer, installee: estInstallee(), cadre: dansUnCadre(), enLigne: !!document.querySelector('link[rel="manifest"]') };
}
function InstallerBouton({ className }) {
  const { toast } = useApp(); const I = useInstallation(); if (!I.peut) return null;
  return <button type="button" className={cx('appfoot-v', className)} onClick={async () => { const r = await I.installer(); if (r === 'accepted') toast('Œnotrack est installé : retrouvez-le sur votre écran d’accueil.'); }} title="Installer Œnotrack comme une application (sans magasin d’applications)">📲 Installer l’application</button>;
}
function InstallerCard() {
  const { toast } = useApp(); const I = useInstallation();
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || ''; const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document); const android = /Android/.test(ua);
  return (
    <Sec title="📲 Application sur téléphone, tablette et ordinateur">
      <div className="card space-y-3 p-4" data-installer="">
        {I.installee ? <Notice tone="ok" title="Œnotrack est installé">Vous l’utilisez en ce moment comme une application : il s’ouvre depuis l’écran d’accueil, en plein écran, même sans réseau dans la cave.</Notice>
          : I.cadre || !I.enLigne ? <Notice tone="info" title="À installer depuis Œnotrack en ligne">Ici, Œnotrack est affiché dans une autre page (claude.ai ou fichier ouvert) : un navigateur ne peut pas l’installer depuis cet endroit. Ouvrez votre adresse d’Œnotrack en ligne (Paramètres › 💾 Sauvegarde &amp; Drive › « Mettre Œnotrack en ligne ») sur le téléphone, puis installez-le comme ci-dessous.</Notice>
            : I.peut ? <div className="flex flex-wrap items-center gap-3"><Btn kind="primary" onClick={async () => { const r = await I.installer(); if (r === 'accepted') toast('Œnotrack est installé : retrouvez-le sur votre écran d’accueil.'); }}>📲 Installer l’application</Btn><span className="help">Aucun magasin d’applications : Œnotrack s’ajoute à l’écran d’accueil et s’ouvre en plein écran.</span></div>
              : <p className="text-sm">Votre navigateur propose l’installation dans son menu (voir ci-dessous).</p>}
        <ul className="ml-5 list-disc space-y-1 text-sm">
          <li className={android ? 'font-semibold' : ''}><b>Android (Chrome)</b> : menu <b>⋮</b> › <b>« Installer l’application »</b> (ou « Ajouter à l’écran d’accueil »). Œnotrack apparaît avec les autres applications.</li>
          <li className={ios ? 'font-semibold' : ''}><b>iPhone, iPad (Safari)</b> : bouton <b>Partager</b> › <b>« Sur l’écran d’accueil »</b>.</li>
          <li><b>Ordinateur (Chrome, Edge)</b> : icône d’installation à droite de la barre d’adresse, ou menu › « Installer Œnotrack ».</li>
        </ul>
        <p className="help">Installée, l’application utilise les mêmes données que le navigateur pour cette adresse, s’ouvre même sans réseau (vignes, cave) et se met à jour toute seule quand une nouvelle version est mise en ligne. Pour retrouver les données sur plusieurs appareils : synchronisation par votre Drive.</p>
      </div>
    </Sec>
  );
}
