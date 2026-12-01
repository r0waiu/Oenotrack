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
const installerForce = () => !!(window.__oenotrackTests && window.__installerForcer);
const installerEtat = (I, vu) => ({ installee: I.installee, cadre: installerForce() ? false : I.cadre, enLigne: installerForce() || I.enLigne, vu });
// 0.66.0-alpha.1 : fiche commune (bandeau, icône, pied de page) — gestes du système, « Ne plus afficher » pour l'icône flottante
function InstallerFiche({ onClose, onMasquer, masquerLabel }) {
  return <Sheet title="📲 Installer Œnotrack" onClose={onClose}><InstallerGuide />{onMasquer ? <div className="mt-3"><button type="button" className="btn" onClick={onMasquer} data-installer-masquer="">{masquerLabel}</button></div> : null}</Sheet>;
}
// pied de page : « 📲 Installer » tant qu'Œnotrack n'est pas installé (avant : seulement quand le navigateur proposait l'installation)
function InstallerBouton({ className }) {
  const I = useInstallation(); const [f, setF] = useState(false);
  if (!installPiedAAfficher(installerEtat(I, false))) return null;
  return <><button type="button" className={cx('appfoot-v', className)} onClick={() => setF(true)} title="Installer Œnotrack comme une application (sans magasin d’applications)" data-installer-pied="">📲 Installer l’application</button>{f ? <InstallerFiche onClose={() => setF(false)} /> : null}</>;
}
// icône flottante en bas à droite (au-dessous des fiches ouvertes), masquable sur cet appareil
function InstallerIcone() {
  const I = useInstallation(); const [vu, setVu] = useState(installIconeVu); const [f, setF] = useState(false);
  if (!installIconeAAfficher(installerEtat(I, vu))) return null;
  const masquer = () => { installIconeMarquer('ferme'); setVu(true); setF(false); };
  return (
    <>
      <div className="installer-fab-place no-print" aria-hidden="true" />
      <button type="button" className="btn btn-primary installer-fab no-print" onClick={() => setF(true)} aria-label="Installer Œnotrack" title="Installer Œnotrack" data-installer-icone=""><span aria-hidden="true">📲</span></button>
      {f ? <InstallerFiche onClose={() => setF(false)} onMasquer={masquer} masquerLabel="Ne plus afficher l’icône" /> : null}
    </>
  );
}
// 0.66.0-alpha.1 : système et navigateur reconnus (16zc), gestes du système choisi ; les cinq systèmes restent consultables
const installUa = () => { try { return navigator.userAgent || ''; } catch (e) { return ''; } };
const installTactile = () => { try { return 'ontouchend' in document || (navigator.maxTouchPoints || 0) > 1; } catch (e) { return false; } };
function InstallerGuide({ titre = true }) {
  const I = useInstallation(); const ua = installUa();
  const detecte = installSysteme(ua, installTactile()); const nav = installNavigateur(ua);
  const [sel, setSel] = useState(detecte || 'windows'); const [fait, setFait] = useState('');
  const E = installEtapes(sel, sel === detecte ? nav : '');
  const ailleurs = I.cadre || !I.enLigne; let hote = ''; try { hote = window.location.hostname; } catch (e) { /* ignoré */ }
  const adresse = ailleurs || !siteOfficielIci(hote) ? OENOTRACK_SITE.replace(/^https:\/\//, '') : '';
  const installer = async () => { const r = await I.installer(); if (r === 'accepted') { installBandeauMarquer('installe'); installIconeMarquer('installe'); setFait('ok'); } };
  return (
    <div className="space-y-3" data-install-guide="">
      {titre ? <p className="text-sm">Gratuit, sans magasin d’applications : Œnotrack s’installe comme une application sur Windows, macOS, iPhone et iPad, Android et Linux. Il s’ouvre en plein écran, fonctionne sans réseau et se met à jour tout seul.</p> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Système">
        {INSTALL_SYSTEMES.map((s) => <button key={s.id} type="button" className={cx('btn btn-sm', sel === s.id && 'btn-primary')} aria-pressed={sel === s.id} onClick={() => setSel(s.id)} data-install-systeme={s.id}><span aria-hidden="true">{s.icone} </span>{s.nom}{s.id === detecte ? <span className="chip chip-ok ml-1" data-install-detecte="">votre appareil</span> : null}</button>)}
      </div>
      {I.installee && sel === detecte ? <Notice tone="ok" title="Œnotrack est installé">Vous l’utilisez en ce moment comme une application.</Notice>
        : fait ? <Notice tone="ok" title="Œnotrack est installé">Retrouvez-le avec vos autres applications.</Notice>
          : I.peut && sel === detecte ? <div className="flex flex-wrap items-center gap-3"><Btn kind="primary" onClick={installer} data-install-maintenant="">📲 Installer maintenant</Btn><span className="help">Votre navigateur le permet directement.</span></div> : null}
      {E ? <div className="card p-3" data-install-etapes={sel}>
        <p className="text-sm font-semibold">{(INSTALL_SYSTEMES.find((s) => s.id === sel) || {}).nom} · {INSTALL_NAVIGATEURS[E.navigateur]}</p>
        {adresse ? <p className="mt-1 text-sm" data-install-adresse=""><span>Ouvrez cette adresse dans le navigateur, puis suivez les étapes :</span> <a className="linkish font-semibold" href={OENOTRACK_SITE} target="_blank" rel="noopener noreferrer" translate="no">{adresse}</a></p> : null}
        <ol className="ml-5 mt-1 list-decimal space-y-1 text-sm">{E.etapes.map((t) => <li key={t}>{t}</li>)}</ol>
        <p className="help mt-2">{E.resultat}</p>
        <p className="help">{`Navigateurs : ${E.navigateurs}.`}</p>
        {E.conseil ? <div className="mt-2"><Notice tone="warn" title="Autre navigateur conseillé">{E.conseil}</Notice></div> : null}
      </div> : null}
    </div>
  );
}
function InstallerCard() {
  const I = useInstallation();
  return (
    <Sec title="📲 Application sur téléphone, tablette et ordinateur">
      <div className="card space-y-3 p-4" data-installer="">
        {I.installee ? <Notice tone="ok" title="Œnotrack est installé">Vous l’utilisez en ce moment comme une application : il s’ouvre depuis l’écran d’accueil, en plein écran, même sans réseau dans la cave.</Notice>
          : I.cadre || !I.enLigne ? <Notice tone="info" title="À installer depuis Œnotrack en ligne">Ici, Œnotrack est affiché dans une autre page (claude.ai ou fichier ouvert) : un navigateur ne peut pas l’installer depuis cet endroit. Ouvrez votre adresse d’Œnotrack en ligne (Paramètres › 💾 Sauvegarde &amp; Drive › « Mettre Œnotrack en ligne ») sur le téléphone, puis installez-le comme ci-dessous.</Notice> : null}
        <InstallerGuide />
        <p className="help">Installée, l’application utilise les mêmes données que le navigateur pour cette adresse, s’ouvre même sans réseau (vignes, cave) et se met à jour toute seule quand une nouvelle version est mise en ligne. Pour retrouver les données sur plusieurs appareils : synchronisation par votre Drive.</p>
      </div>
    </Sec>
  );
}
// bandeau proposé une seule fois sur cet appareil (Œnotrack en ligne, application pas encore installée) ; tests : window.__installerForcer
function InstallerBandeau() {
  const I = useInstallation(); const [vu, setVu] = useState(installBandeauVu); const [guide, setGuide] = useState(false);
  if (!installBandeauAAfficher(installerEtat(I, vu))) return null;
  const fermer = (choix) => { installBandeauMarquer(choix); setVu(true); setGuide(false); };
  return (
    <div className="wrap pb-3" data-installer-bandeau="">
      <Notice tone="info" title="📲 Installer Œnotrack sur cet appareil">
        <span>Gratuit, sans magasin d’applications, sur Windows, macOS, iPhone et iPad, Android et Linux : Œnotrack s’ouvre en plein écran, même sans réseau.</span>{' '}
        <span className="inline-flex flex-wrap gap-2 align-middle">
          {I.peut ? <Btn kind="primary" className="btn-sm" onClick={async () => { const r = await I.installer(); if (r === 'accepted') { installIconeMarquer('installe'); fermer('installe'); } }} data-installer-bandeau-installer="">Installer</Btn> : null}
          <button type="button" className="btn btn-sm" onClick={() => setGuide(true)} data-installer-bandeau-guide="">Comment faire ?</button>
          <button type="button" className="btn btn-sm" onClick={() => fermer('ferme')} data-installer-bandeau-fermer="">Ne plus afficher</button>
        </span>
      </Notice>
      {guide ? <InstallerFiche onClose={() => setGuide(false)} onMasquer={() => fermer('ferme')} masquerLabel="Ne plus afficher ce bandeau" /> : null}
    </div>
  );
}
