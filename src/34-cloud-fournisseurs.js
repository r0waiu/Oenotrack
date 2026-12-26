/* ============ STOCKAGE DRIVE : connecteurs Google Drive, OneDrive, Dropbox, dossier de l'ordinateur et dossier réseau (0.34.0-alpha.1) ============ */
// Connexion dans le navigateur, sans serveur : Google (Google Identity Services, jeton d'une heure), Microsoft et Dropbox
// (OAuth 2 « code + PKCE », jeton renouvelé seul). 0.95.0-alpha.1 : Google aussi en « code + PKCE » avec un jeton renouvelé seul quand le
// site a son relais (config.json › google.relais, functions/api/google-jeton.js : il garde le secret de Google, rien d'autre). Les identifiants publics de l'application (client ID, app key) viennent de
// config.json, posé à côté d'index.html, ou de Paramètres › Sauvegarde & Drive › Identifiants des services.
const CLOUD_CONFIG_KEY = 'oenotrack-config'; const CLOUD_JETONS_KEY = 'oenotrack-cloud-jetons'; const CLOUD_PKCE_KEY = 'oenotrack-pkce';
let CLOUD_CONFIG_FICHIER = {};
const cloudConfigLocale = () => { try { return JSON.parse(window.localStorage.getItem(CLOUD_CONFIG_KEY) || '{}') || {}; } catch (e) { return {}; } };
function cloudConfig() {
  const a = CLOUD_CONFIG_FICHIER || {}; const b = cloudConfigLocale(); const pick = (k, c) => ((b[k] || {})[c] || (a[k] || {})[c] || '').trim();
  return { google: { clientId: pick('google', 'clientId'), relais: pick('google', 'relais') }, microsoft: { clientId: pick('microsoft', 'clientId') }, dropbox: { appKey: pick('dropbox', 'appKey') } };
}
async function cloudChargerConfig() {
  if (cloudIntegre()) return cloudConfig();
  try { const r = await fetch('config.json', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j && typeof j === 'object' && !Array.isArray(j)) CLOUD_CONFIG_FICHIER = j; } } catch (e) { /* pas de config.json (claude.ai, fichier ouvert en local) */ }
  try { window.dispatchEvent(new Event('oenotrack-config')); } catch (e) { /* ignoré */ } // mentions légales (0.21.0-alpha.1) : relues à la réception
  try { GD.sonderRelais(); } catch (e) { /* ignoré */ } // 0.95.0-alpha.1 : relais de connexion Google du site (connu avant le clic)
  return cloudConfig();
}
// config.json à déposer à côté d'index.html : celui du site, complété (identifiants des services, mentions légales…) — rien n'est perdu
const configFichierAvec = (patch) => ({ ...(CLOUD_CONFIG_FICHIER && typeof CLOUD_CONFIG_FICHIER === 'object' ? CLOUD_CONFIG_FICHIER : {}), ...(patch || {}) });
const cloudRetourUrl = () => `${window.location.origin}${window.location.pathname}`;
// page ouverte dans claude.ai (cadre intégré) : pas de connexion directe possible aux services
const cloudIntegre = () => { try { return window.self !== window.top; } catch (e) { return true; } };
// jetons des services (0.38.0-alpha.1 : dans le coffre de l'appareil, secret « cloudJetons », chiffré ; plus en clair dans le navigateur)
const jetonsTous = () => { if (typeof coffrePret === 'function' && coffrePret()) { if (window.localStorage.getItem(CLOUD_JETONS_KEY)) coffreMigrerSecrets(); return { ...(coffreSecret('cloudJetons') || {}) }; } try { return JSON.parse(window.localStorage.getItem(CLOUD_JETONS_KEY) || '{}') || {}; } catch (e) { return {}; } };
const jetonsLire = (f) => jetonsTous()[f] || null;
const jetonsEcrire = (f, j) => { try { const all = jetonsTous(); if (j) all[f] = j; else delete all[f]; if (typeof coffrePret === 'function' && coffrePret()) { coffreSecretEcrire('cloudJetons', Object.keys(all).length ? all : null); window.localStorage.removeItem(CLOUD_JETONS_KEY); } else window.localStorage.setItem(CLOUD_JETONS_KEY, JSON.stringify(all)); } catch (e) { /* ignoré */ } };
// empreinte SHA-256 d'un texte, en hexadécimal ('' si le navigateur ne la calcule pas : page en http)
async function cloudSha256(texte) { try { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte))); return Array.from(h).map((x) => x.toString(16).padStart(2, '0')).join(''); } catch (er) { return ''; } }
const b64url = (bytes) => btoa(String.fromCharCode.apply(null, Array.from(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pkceVerifier = () => { const a = new Uint8Array(48); crypto.getRandomValues(a); return b64url(a); };
const oauthEtatAlea = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return b64url(a); }; // 0.58.0-alpha.2 : 128 bits aléatoires
const pkceChallenge = async (v) => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
const qs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
// 0.203.0-alpha.1 : un script demandé deux fois de suite (à l'appui, puis au clic) n'est pris qu'une fois et attendu jusqu'à son arrivée ; après un échec
// de réseau il est redemandé (avant : la balise restée dans la page faisait croire qu'il était là)
const SCRIPTS_DEMANDES = {};
function chargerScript(src) {
  if (SCRIPTS_DEMANDES[src]) return SCRIPTS_DEMANDES[src];
  const p = new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) { res(); return; } const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => res(); s.onerror = () => { delete SCRIPTS_DEMANDES[src]; s.remove(); rej({ reseau: true, message: 'Script de connexion indisponible' }); }; document.head.appendChild(s); });
  SCRIPTS_DEMANDES[src] = p; return p;
}
// 0.85.0-alpha.1 (audit de stabilité) : délai maximal d'une requête (sans réponse au bout de 5 minutes, elle est abandonnée) — avant,
// une requête restée sans réponse laissait la synchronisation « en cours » pour toute la session (plus rien envoyé ni reçu)
const CLOUD_DELAI_MS = 5 * 60 * 1000;
/* 0.203.0-alpha.1 (audit L2-05) — heure du service : l'en-tête Date de ses réponses, comparée à l'horloge de cet appareil. Retenue seulement
   quand deux réponses de suite disent le même écart à 30 secondes près (une réponse tirée du cache du navigateur porte une vieille date),
   jamais pour une requête lente. cloudHorlogeEcart() : millisecondes à ajouter à l'horloge de l'appareil (0 : juste à 5 secondes près, ou
   inconnue). Rien n'est corrigé dans les données : voir 33h-sync-sure.js. */
const CLOUD_HORLOGE = { vu: null, ecart: null }; const CLOUD_HORLOGE_ALERTE_MS = 3 * 60000;
function cloudHorlogeNoter(date, t0, t1) {
  const d = Date.parse(date || ''); if (isNaN(d) || !(t1 >= t0) || t1 - t0 > 10000) return CLOUD_HORLOGE.ecart;
  const x = Math.round(d + 500 - (t0 + t1) / 2); if (CLOUD_HORLOGE.vu !== null && Math.abs(CLOUD_HORLOGE.vu - x) <= 30000) CLOUD_HORLOGE.ecart = x; CLOUD_HORLOGE.vu = x; return CLOUD_HORLOGE.ecart;
}
const cloudHorlogeEcart = () => (CLOUD_HORLOGE.ecart !== null && Math.abs(CLOUD_HORLOGE.ecart) > 5000 ? CLOUD_HORLOGE.ecart : 0);
// phrase à montrer quand l'horloge de l'appareil est fausse de plus de trois minutes ('' sinon)
function cloudHorlogeTexte(ecart) {
  const x = num(ecart); if (Math.abs(x) < CLOUD_HORLOGE_ALERTE_MS) return ''; const m = Math.round(Math.abs(x) / 60000);
  const h = Math.round(m / 60); const j = Math.round(m / 1440);
  if (j >= 2) return x > 0 ? `L’horloge de cet appareil retarde de ${j} jours : réglez sa date et son heure.` : `L’horloge de cet appareil avance de ${j} jours : réglez sa date et son heure.`;
  if (h >= 2) return x > 0 ? `L’horloge de cet appareil retarde de ${h} heures : réglez sa date et son heure.` : `L’horloge de cet appareil avance de ${h} heures : réglez sa date et son heure.`;
  return x > 0 ? `L’horloge de cet appareil retarde de ${m} minutes : réglez sa date et son heure.` : `L’horloge de cet appareil avance de ${m} minutes : réglez sa date et son heure.`;
}
async function cloudFetch(url, opts, jeton) {
  let r; const o = opts || {};
  const ac = typeof AbortController !== 'undefined' && !o.signal ? new AbortController() : null;
  const t0 = Date.now(); const t = ac ? setTimeout(() => ac.abort(), (typeof window !== 'undefined' && window.__cloudDelaiMs) || CLOUD_DELAI_MS) : null;
  try { r = await fetch(url, { ...o, ...(ac ? { signal: ac.signal } : {}), headers: { ...(o.headers || {}), ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) } }); } catch (er) { throw { reseau: true, message: ac && ac.signal.aborted ? 'Pas de réponse du service (délai dépassé)' : 'Pas de réseau' }; } finally { if (t) clearTimeout(t); }
  try { if (!/[?&]alt=media/.test(String(url))) cloudHorlogeNoter(r.headers && r.headers.get('date'), t0, Date.now()); } catch (er) { /* en-tête non lisible */ }
  if (r.status === 401) throw { auth: true, message: 'Connexion expirée' };
  return r;
}
async function httpErreur(r, extra) {
  let t = ''; try { t = await r.text(); } catch (e) { t = ''; }
  if (r.status === 412 || r.status === 409 && /conflict/i.test(t)) return { conflit: true, message: t.slice(0, 200) };
  if (r.status === 404 || /not_found/.test(t)) return { introuvable: true, message: t.slice(0, 200) };
  // 0.203.0-alpha.1 (audit L2-03) : espace du service plein — ne passera pas tout seul, dit à part (Google : storageQuotaExceeded ; OneDrive :
  // 507, quotaLimitReached ; Dropbox : insufficient_space)
  if (r.status === 507 || (r.status >= 400 && r.status < 500 && /storageQuotaExceeded|storage quota has been exceeded|teamDriveFileLimitExceeded|quotaLimitReached|insufficientStorage|insufficient_space/i.test(t))) return { plein: true, message: 'L’espace de stockage du service est plein.' };
  if (r.status === 429 || r.status >= 500) return { reseau: true, message: `Service momentanément indisponible (${r.status})` };
  if (r.status === 403 && /quota|rate/i.test(t)) return { reseau: true, message: 'Trop de demandes : nouvel essai dans un instant' };
  return { autre: true, message: `${extra || 'Erreur'} (${r.status}) ${t.slice(0, 160)}` };
}
// retour d'une connexion Microsoft / Dropbox (?code=…&state=…) : échange du code contre les jetons
async function cloudRetourConnexion() {
  const p = new URLSearchParams(window.location.search); const code = p.get('code'); const st = p.get('state'); const err = p.get('error');
  if (!code && !err) { cloudPkceNettoyer(); return null; }
  let att = null; try { att = JSON.parse(window.sessionStorage.getItem(CLOUD_PKCE_KEY) || window.localStorage.getItem(CLOUD_PKCE_KEY) || 'null'); } catch (e) { att = null; }
  try { window.history.replaceState(window.history.state, '', window.location.pathname + window.location.hash); } catch (e) { /* ignoré */ }
  try { window.sessionStorage.removeItem(CLOUD_PKCE_KEY); window.localStorage.removeItem(CLOUD_PKCE_KEY); } catch (e) { /* ignoré */ }
  if (!att || att.st !== st || cloudPkcePerime(att)) return { erreur: 'Connexion interrompue : recommencez.' }; // 0.92.0-alpha.1 : demande de plus de 15 minutes refusée
  if (err) return { fournisseur: att.f, erreur: err === 'access_denied' ? 'Connexion refusée.' : `Connexion impossible (${p.get('error_description') || err}).` };
  const F = CLOUD_FOURNISSEURS[att.f]; if (!F || !F.echanger) return { erreur: 'Service inconnu.' };
  try { await F.echanger(code, att.v); return { fournisseur: att.f, ok: true }; } catch (e) { return { fournisseur: att.f, erreur: (e && e.message) || 'Connexion impossible.' }; }
}
// 0.92.0-alpha.1 (audit S-m11) : le vérificateur PKCE d'une connexion abandonnée ne reste plus dans le navigateur — une demande de plus
// de 15 minutes (ou sans date : version antérieure) est effacée au démarrage et refusée au retour
const CLOUD_PKCE_MAX_MS = 15 * 60 * 1000;
const cloudPkcePerime = (att, maintenant) => !att || !att.le || (maintenant || Date.now()) - att.le > CLOUD_PKCE_MAX_MS || att.le > (maintenant || Date.now()) + 60000;
function cloudPkceNettoyer(maintenant) {
  let n = 0;
  [() => window.sessionStorage, () => window.localStorage].forEach((lieu) => {
    try { const S = lieu(); const t = S.getItem(CLOUD_PKCE_KEY); if (!t) return; let att = null; try { att = JSON.parse(t); } catch (e) { att = null; } if (cloudPkcePerime(att, maintenant)) { S.removeItem(CLOUD_PKCE_KEY); n += 1; } } catch (e) { /* ignoré */ }
  });
  return n;
}
// 0.92.0-alpha.1 (audit S-M3) : droits demandés aux services — « reduite » par défaut pour une nouvelle connexion (Google : seulement les
// fichiers et dossiers créés par Œnotrack ; OneDrive : seulement vos fichiers), « etendue » sur choix (dossier partagé entre plusieurs
// comptes). Un jeton d'avant 0.92 (sans portée notée) garde l'accès étendu : rien ne casse, « Réduire l'accès » est proposé.
const CLOUD_PORTEES = ['reduite', 'etendue'];
function cloudPortee(f) {
  const j = jetonsLire(f) || null; if (j && CLOUD_PORTEES.includes(j.portee)) return j.portee;
  return j && (j.acces || j.refresh || j.email) ? 'etendue' : 'reduite';
}
const cloudPorteeNoter = (f, portee) => { if (!CLOUD_PORTEES.includes(portee)) return; const j = jetonsLire(f) || {}; jetonsEcrire(f, { ...j, portee }); };
// ce que voit le service, en clair (Sauvegarde & Drive) ; Dropbox : selon le type de l'application (config.json › dropbox.dossierApplication)
function cloudPorteeTexte(f, portee) {
  const p = portee || cloudPortee(f);
  if (f === 'google') return p === 'reduite' ? 'Accès réduit : Œnotrack ne voit dans votre Google Drive que les dossiers et fichiers qu’il a créés lui-même.' : 'Accès étendu : Œnotrack peut lire et modifier tous les fichiers de votre Google Drive (nécessaire pour un dossier partagé entre plusieurs comptes Google).';
  if (f === 'onedrive') return p === 'reduite' ? 'Accès réduit : Œnotrack n’accède qu’à vos propres fichiers OneDrive.' : 'Accès étendu : Œnotrack accède à vos fichiers OneDrive et à tous ceux qui sont partagés avec vous (nécessaire pour le dossier d’un collègue avec un compte professionnel).';
  if (f === 'dropbox') return cloudDropboxDossierApp() ? 'Accès réduit : Œnotrack ne voit dans votre Dropbox que son propre dossier (Applications › Œnotrack).' : 'Accès complet : l’application Dropbox de ce site peut lire et modifier tous les fichiers de votre Dropbox.';
  return '';
}
const cloudDropboxDossierApp = () => { const a = (CLOUD_CONFIG_FICHIER && CLOUD_CONFIG_FICHIER.dropbox) || {}; const b = cloudConfigLocale().dropbox || {}; return !!(b.dossierApplication || a.dossierApplication); };
async function cloudRedirigerPkce(f, url, params) {
  const v = pkceVerifier(); const ch = await pkceChallenge(v); const st = `${f}.${oauthEtatAlea()}`; // 0.58.0-alpha.2 (audit A16) : « state » tiré par crypto.getRandomValues
  const att = JSON.stringify({ f, v, st, le: Date.now() }); try { window.sessionStorage.setItem(CLOUD_PKCE_KEY, att); window.localStorage.setItem(CLOUD_PKCE_KEY, att); } catch (e) { /* ignoré */ }
  window.location.assign(`${url}?${qs({ ...params, state: st, code_challenge: ch, code_challenge_method: 'S256', redirect_uri: cloudRetourUrl(), response_type: 'code' })}`);
}
async function jetonForm(url, body) {
  let r; try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: qs(body) }); } catch (e) { throw { reseau: true, message: 'Pas de réseau' }; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { if (r.status >= 500) throw { reseau: true, message: 'Service indisponible' }; throw { auth: true, message: j.error_description || j.error || `Connexion refusée (${r.status})` }; }
  return j;
}
const multipart = (meta, contenu, mime) => { const b = `oenotrack${oauthEtatAlea()}`; return { type: `multipart/related; boundary=${b}`, body: new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime || 'application/octet-stream'}\r\n\r\n`, contenu, `\r\n--${b}--`]) }; };

/* ---------- Google Drive (API v3) ---------- */
// 0.95.0-alpha.1 — relais de connexion du site (functions/api/google-jeton.js) : chemin relatif au site seulement (« api/google-jeton »),
// jamais une adresse complète ni un autre site ; demandes en POST JSON (le service worker ne garde jamais un POST)
const gdRelaisChemin = (r) => { const c = String(r || '').trim(); return /^\/?[\w-]+(\/[\w-]+)*$/.test(c) ? c : ''; };
// portée accordée d'après la réponse de Google : drive.file → réduite, drive → étendue, rien du Drive → « aucune », inconnue → ''
function gdPorteeDeScope(scope) {
  if (typeof scope !== 'string' || !scope.trim()) return '';
  const L = scope.trim().split(/\s+/);
  if (L.includes('https://www.googleapis.com/auth/drive')) return 'etendue';
  if (L.includes('https://www.googleapis.com/auth/drive.file')) return 'reduite';
  return 'aucune';
}
async function gdRelais(url, corps) {
  let r; try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps), cache: 'no-store', credentials: 'same-origin' }); } catch (e) { throw { reseau: true, message: 'Pas de réseau' }; }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (r.status >= 500 || r.status === 429) throw { reseau: true, message: 'Service indisponible' };
  throw { auth: true, code: String((j && j.error) || ''), message: (j && (j.error_description || j.error)) || `Connexion refusée (${r.status})` };
}
const GD = {
  id: 'google', nom: 'Google Drive', partages: true, portees: true,
  // 0.92.0-alpha.1 (audit S-M3) : « drive.file » par défaut (fichiers et dossiers créés par Œnotrack), « drive » sur choix
  SCOPES: { reduite: 'https://www.googleapis.com/auth/drive.file', etendue: 'https://www.googleapis.com/auth/drive' },
  get scope() { return this.SCOPES[cloudPortee('google')]; },
  pret: () => !!cloudConfig().google.clientId,
  // 0.203.0-alpha.1 (audit L7-08) : le programme de connexion de Google n'est plus chargé à l'affichage d'une page — seulement à l'appui sur un
  // bouton de connexion (preparer), ou à l'ouverture quand un dossier Google est déjà relié par la fenêtre d'une heure (precharger, 68g)
  GIS: 'https://accounts.google.com/gsi/client',
  gisPret: () => !!(window.google && window.google.accounts && window.google.accounts.oauth2),
  precharger() { this.sonderRelais().then(() => { const j = jetonsLire('google') || {}; if (!j.refresh && !this.durable()) this.preparer(); }); },
  preparer() { if (this._relais === null && this.relaisUrl()) return; if (this.pret() && !cloudIntegre() && !this.durable() && !this.gisPret()) chargerScript(this.GIS).catch(() => null); },
  // 0.95.0-alpha.1 — relais du site (connexion durable) : adresse relative au site seulement (jamais un autre site) ; sa disponibilité est
  // demandée au chargement (POST « etat » : jamais mis en cache par le service worker) pour être connue au moment du clic, sans attente
  relaisUrl() { const r = gdRelaisChemin(cloudConfig().google.relais); if (!r || typeof window === 'undefined') return ''; try { return new URL(r, window.location.href).href; } catch (e) { return ''; } },
  _relais: null,
  sonderRelais() {
    if (this._relais !== null || cloudIntegre() || !this.pret() || !this.relaisUrl()) return Promise.resolve(!!this._relais);
    return gdRelais(this.relaisUrl(), { grant_type: 'etat' }).then((j) => { this._relais = !!(j && j.pret); return this._relais; }).catch(() => false);
  },
  durable() { return this._relais === true && !!this.relaisUrl(); },
  // à appeler dans un clic. Relais prêt : page de Google (accès hors ligne, accord redemandé pour obtenir le jeton de renouvellement), retour
  // ici puis echanger() ; sinon fenêtre de connexion Google (Google Identity Services), refermée seule si l'accord est déjà donné
  connecter(o) {
    const cfg = cloudConfig().google; if (!cfg.clientId) return Promise.reject({ config: true, message: 'Identifiant Google à renseigner.' });
    const portee = o && CLOUD_PORTEES.includes(o.portee) ? o.portee : cloudPortee('google'); const scope = this.SCOPES[portee];
    if (this.durable() && !(o && o.fenetre)) {
      const j0 = jetonsLire('google') || {};
      return cloudRedirigerPkce('google', 'https://accounts.google.com/o/oauth2/v2/auth', { client_id: cfg.clientId, scope, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'false', login_hint: j0.email || undefined })
        .then(() => new Promise(() => null)); // la page part chez Google : rien ne continue ici
    }
    const go = () => new Promise((res, rej) => {
      const j0 = jetonsLire('google') || {};
      // include_granted_scopes: false — le jeton ne couvre que la portée demandée, même si un accès plus large a été accordé avant
      const tc = window.google.accounts.oauth2.initTokenClient({ client_id: cfg.clientId, scope, include_granted_scopes: false, prompt: '', login_hint: j0.email || undefined, hint: j0.email || undefined,
        callback: (r) => { if (!r || r.error) { rej({ auth: true, message: (r && (r.error_description || r.error)) || 'Connexion refusée.' }); return; } if (window.google.accounts.oauth2.hasGrantedAllScopes && !window.google.accounts.oauth2.hasGrantedAllScopes(r, scope)) { rej({ auth: true, message: 'Cochez l’accès à Google Drive dans la fenêtre de Google pour qu’Œnotrack puisse y enregistrer ses données.' }); return; } jetonsEcrire('google', { ...j0, acces: r.access_token, exp: Date.now() + (num(r.expires_in) - 90) * 1000, portee }); res(true); },
        error_callback: (e) => rej({ annule: true, message: e && e.type === 'popup_closed' ? 'Fenêtre de connexion fermée.' : 'Connexion interrompue (fenêtre bloquée ?).' }) });
      tc.requestAccessToken();
    });
    if (this.gisPret()) return go();
    // la fenêtre de Google ne s'ouvre que dans un geste récent : programme arrivé trop tard → un second appui est demandé, en clair
    const t0 = Date.now(); const gesteEncoreLa = () => { const a = typeof navigator !== 'undefined' && navigator.userActivation; return a ? a.isActive : Date.now() - t0 < 800; };
    return chargerScript(this.GIS).then(() => (gesteEncoreLa() ? go() : Promise.reject({ annule: true, encore: true, message: 'La connexion à Google est prête : appuyez de nouveau sur le bouton de connexion.' })));
  },
  // retour de la page de Google (relais) : code échangé par le relais ; portée lue dans la réponse de Google
  async echanger(code, v) {
    const url = this.relaisUrl(); if (!url) throw { auth: true, message: 'Relais de connexion Google absent de ce site.' };
    const j = await gdRelais(url, { grant_type: 'authorization_code', code, code_verifier: v, redirect_uri: cloudRetourUrl(), client_id: cloudConfig().google.clientId });
    if (!j || !j.access_token) throw { auth: true, message: 'Connexion Google refusée.' };
    const portee = gdPorteeDeScope(j.scope); if (portee === 'aucune') throw { auth: true, message: 'Cochez l’accès à Google Drive dans la page de Google pour qu’Œnotrack puisse y enregistrer ses données.' };
    const j0 = jetonsLire('google') || {};
    jetonsEcrire('google', { email: j0.email, acces: j.access_token, refresh: j.refresh_token || undefined, exp: Date.now() + (num(j.expires_in) - 90) * 1000, portee: portee || cloudPortee('google') });
  },
  // jeton d'accès valable ; expiré avec un jeton de renouvellement → renouvelé par le relais, sans fenêtre ni clic (0.95.0-alpha.1)
  async jeton() {
    const j = jetonsLire('google'); if (j && j.acces && j.exp > Date.now()) return j.acces;
    if (j && j.refresh && this.relaisUrl()) return this.rafraichir();
    throw { auth: true, renouveler: true, message: 'Connexion Google à renouveler (1 clic).' };
  },
  _rafr: null,
  rafraichir() {
    if (this._rafr) return this._rafr; // une seule demande à la fois (synchronisation et documents en parallèle)
    const tache = (async () => {
      const j = jetonsLire('google') || {}; let n;
      try { n = await gdRelais(this.relaisUrl(), { grant_type: 'refresh_token', refresh_token: j.refresh, client_id: cloudConfig().google.clientId }); }
      catch (e) {
        // 0.203.0-alpha.1 : la connexion permanente n'est oubliée que si Google dit lui-même que l'autorisation n'existe plus (invalid_grant) ; un autre
        // refus (page d'accueil d'un wifi, filtre du réseau, relais mal réglé) est passager : elle est gardée, nouvel essai à la synchronisation suivante
        if (e && e.auth && e.code !== 'invalid_grant') throw { reseau: true, message: 'Service indisponible' };
        if (e && e.auth) { const k = jetonsLire('google') || {}; if (k.refresh === j.refresh) { const { refresh, ...reste } = k; jetonsEcrire('google', reste); } throw { auth: true, renouveler: true, message: 'Connexion Google à renouveler (autorisation retirée ou expirée).' }; }
        throw e;
      }
      if (!n || !n.access_token) throw { reseau: true, message: 'Service indisponible' };
      const k = jetonsLire('google') || {};
      jetonsEcrire('google', { ...k, acces: n.access_token, refresh: n.refresh_token || k.refresh || j.refresh, exp: Date.now() + (num(n.expires_in) - 90) * 1000 });
      return n.access_token;
    })();
    this._rafr = tache; const fin = () => { if (this._rafr === tache) this._rafr = null; }; tache.then(fin, fin);
    return tache;
  },
  async api(chemin, opts, base) { const r = await cloudFetch(`${base || 'https://www.googleapis.com'}${chemin}`, opts, await this.jeton()); if (!r.ok) throw await httpErreur(r, 'Google Drive'); return r; },
  async compte() { const j = await (await this.api('/drive/v3/about?fields=user(displayName,emailAddress)')).json(); const u = j.user || {}; const t = jetonsLire('google') || {}; jetonsEcrire('google', { ...t, email: u.emailAddress }); return { nom: u.displayName || '', email: u.emailAddress || '' }; },
  async liste(q, champs) {
    const out = []; let page = '';
    do {
      const j = await (await this.api(`/drive/v3/files?${qs({ q, fields: `nextPageToken,files(${champs || 'id,name'})`, pageSize: 200, supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', pageToken: page })}`)).json();
      out.push(...(j.files || [])); page = j.nextPageToken || '';
    } while (page && out.length < 2000);
    return out;
  },
  async dossiers(parent) {
    const q = parent === 'partages' ? "sharedWithMe and mimeType='application/vnd.google-apps.folder' and trashed=false" : `'${(parent && parent.id) || 'root'}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    return (await this.liste(q)).map((x) => ({ id: x.id, nom: x.name })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  },
  async creerDossier(parent, nom) { const j = await (await this.api('/drive/v3/files?supportsAllDrives=true&fields=id,name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nom, mimeType: 'application/vnd.google-apps.folder', parents: [(parent && parent.id) || 'root'] }) })).json(); return { id: j.id, nom: j.name }; },
  esc: (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"),
  async trouver(parentId, nom, dossier) { const L = await this.liste(`name='${this.esc(nom)}' and '${parentId}' in parents and trashed=false${dossier ? " and mimeType='application/vnd.google-apps.folder'" : ''}`, 'id,name,version,size'); return L[0] || null; },
  _sous: {},
  async sousDossier(d, nom) { const k = `${d.id}/${nom}`; if (this._sous[k]) return this._sous[k]; let x = await this.trouver(d.id, nom, true); if (!x) x = await this.creerDossier(d, nom); this._sous[k] = x.id; return x.id; },
  // 0.203.0-alpha.1 (audit L2-12) : deux appareils peuvent avoir créé le fichier en même temps dans un dossier vide (Google Drive admet deux
  // fichiers du même nom) — tous les appareils retiennent le même, le plus ancien ; les autres sont rendus dans « doubles »
  async basesDe(d) {
    const L = await this.liste(`name='${this.esc(CLOUD_BASE)}' and '${d.id}' in parents and trashed=false`, 'id,name,version,size,createdTime,headRevisionId,sha256Checksum');
    return L.sort((a, b) => (String(a.createdTime || '') < String(b.createdTime || '') ? -1 : String(a.createdTime || '') > String(b.createdTime || '') ? 1 : String(a.id) < String(b.id) ? -1 : 1));
  },
  async infoBase(d) { const L = await this.basesDe(d); const x = L[0]; return x ? { rev: String(x.version), id: x.id, ...(x.sha256Checksum ? { sha: x.sha256Checksum } : {}), ...(L.length > 1 ? { doubles: L.slice(1).map((y) => ({ ref: y.id, rev: String(y.version) })) } : {}) } : null; },
  async lireBase(d) { const x = (await this.basesDe(d))[0]; if (!x) return null; const r = await this.api(`/drive/v3/files/${x.id}?alt=media&supportsAllDrives=true`); return { texte: await r.text(), rev: String(x.version) }; },
  async metaBase(id) { return (await this.api(`/drive/v3/files/${id}?${qs({ fields: 'id,version,trashed,headRevisionId', supportsAllDrives: 'true' })}`)).json(); },
  async lireDouble(d, ref) { const m = await this.metaBase(ref); return { texte: await (await this.api(`/drive/v3/files/${ref}?alt=media&supportsAllDrives=true`)).text(), rev: String(m.version) }; },
  // à la corbeille seulement si personne n'y a écrit depuis qu'il a été lu
  async jeterDouble(d, ref, rev) { const m = await this.metaBase(ref); if (m.trashed || String(m.version) !== String(rev)) return false; await this.corbeille(d, ref); return true; },
  async envoyer(parentId, nom, contenu, mime, idExistant) {
    const blob = contenu instanceof Blob ? contenu : new Blob([contenu], { type: mime });
    if (idExistant) { const j = await (await this.api(`/upload/drive/v3/files/${idExistant}?${qs({ uploadType: 'media', supportsAllDrives: 'true', fields: 'id,version,headRevisionId' })}`, { method: 'PATCH', headers: { 'Content-Type': mime }, body: blob })).json(); return j; }
    if (blob.size > 4.5 * 1024 * 1024) { // gros fichier : envoi « reprenable »
      const r = await this.api(`/upload/drive/v3/files?${qs({ uploadType: 'resumable', supportsAllDrives: 'true', fields: 'id,version,headRevisionId' })}`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime }, body: JSON.stringify({ name: nom, parents: [parentId] }) });
      const loc = r.headers.get('Location'); if (!loc) throw { autre: true, message: 'Envoi du fichier refusé par Google Drive.' };
      const r2 = await cloudFetch(loc, { method: 'PUT', headers: { 'Content-Type': mime }, body: blob }); if (!r2.ok) throw await httpErreur(r2, 'Google Drive'); return r2.json();
    }
    const m = multipart({ name: nom, parents: [parentId], mimeType: mime }, blob, mime);
    return (await this.api(`/upload/drive/v3/files?${qs({ uploadType: 'multipart', supportsAllDrives: 'true', fields: 'id,version,headRevisionId' })}`, { method: 'POST', headers: { 'Content-Type': m.type }, body: m.body })).json();
  },
  async ecrireBase(d, texte, rev) {
    const x = (await this.basesDe(d))[0] || null; let avant = x ? x.headRevisionId || '' : '';
    if (x && (rev === null || String(x.version) !== String(rev))) throw { conflit: true }; // écrit ailleurs entre-temps
    // 0.203.0-alpha.1 (audit L2-01) : la liste peut retarder — le fichier lui-même est relu juste avant l'envoi (Google Drive n'a pas
    // d'écriture conditionnée : l'envoi est ensuite contrôlé par cloudEnvoiVerifier, 33h)
    if (x) { const m = await this.metaBase(x.id); if (m.trashed || (m.version && String(m.version) !== String(rev))) throw { conflit: true }; avant = m.headRevisionId || avant; }
    const sha = await cloudSha256(texte); const j = await this.envoyer(d.id, CLOUD_BASE, texte, 'application/json', x && x.id);
    return { rev: String(j.version), id: j.id, ...(sha ? { sha } : {}), ...(x && avant && j.headRevisionId ? { avant, tete: j.headRevisionId } : {}) };
  },
  // versions écrites entre celle que nous avions lue (avant) et la nôtre (tete) : notre envoi les a recouvertes ; Google Drive les garde
  // dans les révisions du fichier (30 jours)
  async ecrases(d, w) {
    if (!w || !w.id || !w.tete || !w.avant) return []; let L = []; let page = '';
    do { const j = await (await this.api(`/drive/v3/files/${w.id}/revisions?${qs({ fields: 'nextPageToken,revisions(id,modifiedTime)', pageSize: 1000, pageToken: page })}`)).json(); L = [...L, ...(j.revisions || [])]; page = j.nextPageToken || ''; } while (page && L.length < 5000);
    const i = L.findIndex((x) => x.id === w.avant); const k = L.findIndex((x) => x.id === w.tete); if (i < 0 || k < 0 || k <= i + 1) return [];
    const out = []; for (const x of L.slice(i + 1, k).slice(-5)) out.push(await (await this.api(`/drive/v3/files/${w.id}/revisions/${encodeURIComponent(x.id)}?alt=media`)).text()); return out;
  },
  async listerDocs(d) { const id = await this.sousDossier(d, 'documents'); const o = {}; (await this.liste(`'${id}' in parents and trashed=false`)).forEach((x) => { o[x.name] = x.id; }); return o; },
  async lireDoc(d, ref) { return (await this.api(`/drive/v3/files/${ref}?alt=media&supportsAllDrives=true`)).blob(); },
  async ecrireDoc(d, nom, blob) { const id = await this.sousDossier(d, 'documents'); return (await this.envoyer(id, nom, blob, blob.type || 'application/octet-stream')).id; },
  // 0.124.0-alpha.1 : document réécrit à la même place (rechiffrement après un changement du mot de passe de l'équipe)
  async remplacerDoc(d, nom, blob, ref) { const id = await this.sousDossier(d, 'documents'); const x = ref ? { id: ref } : await this.trouver(id, nom); return (await this.envoyer(id, nom, blob, blob.type || 'application/octet-stream', x && x.id)).id; },
  async ecrireHistorique(d, nom, texte) { const id = await this.sousDossier(d, 'historique'); const x = await this.trouver(id, nom); await this.envoyer(id, nom, texte, 'application/json', x && x.id); },
  // 0.125.0-alpha.1 : copies en clair retirées (33g) — corbeille de Google Drive (récupérable), copie de la base réécrite dans un nouveau fichier
  async corbeille(d, ref) { await this.api(`/drive/v3/files/${ref}?supportsAllDrives=true`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }); },
  async listerHistorique(d) { const id = await this.sousDossier(d, 'historique'); const o = {}; (await this.liste(`'${id}' in parents and trashed=false`)).forEach((x) => { o[x.name] = x.id; }); return o; },
  async lireHistorique(d, ref) { return (await this.api(`/drive/v3/files/${ref}?alt=media&supportsAllDrives=true`)).text(); },
  async remplacerHistorique(d, nom, texte, ref) { const id = await this.sousDossier(d, 'historique'); await this.envoyer(id, nom, texte, 'application/json'); await this.corbeille(d, ref); },
  // le dossier est-il visible avec les droits actuels ? (accès réduit : seulement un dossier créé par Œnotrack avec ce compte)
  async accessible(d) { try { await this.api(`/drive/v3/files/${d.id}?fields=id&supportsAllDrives=true`); return true; } catch (e) { if (e && (e.introuvable || e.autre)) return false; throw e; } },
  // retire l'autorisation donnée à Œnotrack chez Google (toutes les portées) et oublie le jeton ; la portée voulue ensuite est notée
  // (promesse tenue quand Google a répondu, ou après 4 s : une nouvelle demande d'accès ne doit pas partir avant la fin de la révocation)
  revoquer(portee) {
    const j = jetonsLire('google'); jetonsEcrire('google', portee ? { email: (j && j.email) || '', portee } : null);
    return new Promise((res) => {
      let fini = false; const fin = (ok) => { if (!fini) { fini = true; res(!!ok); } };
      // 0.95.0-alpha.1 : connexion durable — le jeton de renouvellement est retiré chez Google par le relais (toute l'autorisation part avec)
      if (j && j.refresh && this.relaisUrl()) { gdRelais(this.relaisUrl(), { grant_type: 'revoke', token: j.refresh }).then((r) => fin(r && r.revoque), () => fin(false)); setTimeout(() => fin(false), 4000); return; }
      try { if (j && j.acces && window.google && window.google.accounts) { window.google.accounts.oauth2.revoke(j.acces, () => fin(true)); setTimeout(() => fin(false), 4000); } else fin(false); } catch (e) { fin(false); }
    });
  },
  // 0.203.0-alpha.1 : se déconnecter n'oublie que le jeton de cet appareil — chez Google l'autorisation est commune à tous les appareils du même
  // compte : la retirer les déconnectait tous (seul « Réduire l'accès » la retire encore, et le dit)
  deconnecter() { jetonsEcrire('google', null); return { revoque: false, message: 'Google Drive n’est plus relié sur cet appareil ; vos autres appareils restent reliés. Pour retirer l’autorisation partout : votre compte Google › Sécurité › Applications et services tiers, puis retirez Œnotrack.' }; },
};

/* ---------- OneDrive (Microsoft Graph), comptes personnels et professionnels ---------- */
const MS = {
  id: 'onedrive', nom: 'OneDrive', partages: true, conditionnel: true, // 0.203.0-alpha.1 : écriture refusée par le service si le fichier a changé (If-Match)
  auto: 'https://login.microsoftonline.com/common/oauth2/v2.0', portees: true,
  // 0.92.0-alpha.1 (audit S-M3) : « Files.ReadWrite » par défaut (vos fichiers), « Files.ReadWrite.All » sur choix (fichiers partagés avec vous)
  SCOPES: { reduite: 'offline_access User.Read Files.ReadWrite', etendue: 'offline_access User.Read Files.ReadWrite.All' },
  get scope() { return this.SCOPES[cloudPortee('onedrive')]; },
  pret: () => !!cloudConfig().microsoft.clientId, precharger() {},
  connecter(o) {
    const c = cloudConfig().microsoft; if (!c.clientId) return Promise.reject({ config: true, message: 'Identifiant Microsoft à renseigner.' });
    if (o && CLOUD_PORTEES.includes(o.portee)) jetonsEcrire('onedrive', { portee: o.portee }); // portée voulue notée avant de partir chez Microsoft (ancien jeton oublié)
    return cloudRedirigerPkce('onedrive', `${this.auto}/authorize`, { client_id: c.clientId, scope: this.scope, response_mode: 'query', prompt: 'select_account' });
  },
  async echanger(code, v) { const c = cloudConfig().microsoft; const j = await jetonForm(`${this.auto}/token`, { client_id: c.clientId, grant_type: 'authorization_code', code, redirect_uri: cloudRetourUrl(), code_verifier: v, scope: this.scope }); jetonsEcrire('onedrive', { acces: j.access_token, refresh: j.refresh_token, exp: Date.now() + (num(j.expires_in) - 120) * 1000, portee: cloudPortee('onedrive') }); },
  async jeton() {
    const j = jetonsLire('onedrive'); if (j && j.acces && j.exp > Date.now()) return j.acces;
    if (!j || !j.refresh) throw { auth: true, message: 'Connexion OneDrive à renouveler.' };
    const c = cloudConfig().microsoft; const n = await jetonForm(`${this.auto}/token`, { client_id: c.clientId, grant_type: 'refresh_token', refresh_token: j.refresh, scope: this.scope });
    jetonsEcrire('onedrive', { ...j, acces: n.access_token, refresh: n.refresh_token || j.refresh, exp: Date.now() + (num(n.expires_in) - 120) * 1000 }); return n.access_token;
  },
  async api(chemin, opts) { const r = await cloudFetch(chemin.startsWith('http') ? chemin : `https://graph.microsoft.com/v1.0${chemin}`, opts, await this.jeton()); if (!r.ok) throw await httpErreur(r, 'OneDrive'); return r; },
  async compte() { const j = await (await this.api('/me?$select=displayName,mail,userPrincipalName')).json(); return { nom: j.displayName || '', email: j.mail || j.userPrincipalName || '' }; },
  item: (d) => (d.driveId ? `/drives/${d.driveId}/items/${d.id}` : `/me/drive/items/${d.id}`),
  enc: (s) => String(s).split('/').map(encodeURIComponent).join('/'),
  async dossiers(parent) {
    if (parent === 'partages') {
      let j; try { j = await (await this.api('/me/drive/sharedWithMe')).json(); } catch (e) { if (e && (e.auth || e.reseau)) throw e; throw { autre: true, message: 'Liste des partages indisponible. Astuce : dans OneDrive, « Ajouter un raccourci à Mes fichiers » sur le dossier partagé, puis choisissez-le dans « Mes fichiers ».' }; }
      return (j.value || []).filter((x) => (x.remoteItem && x.remoteItem.folder) || x.folder).map((x) => { const r = x.remoteItem || x; return { id: r.id, nom: r.name || x.name, driveId: (r.parentReference || {}).driveId }; });
    }
    const out = []; let url = parent && parent.id ? `${this.item(parent)}/children?$top=200` : '/me/drive/root/children?$top=200';
    while (url && out.length < 2000) {
      const j = await (await this.api(url)).json();
      (j.value || []).forEach((x) => { if (x.folder) out.push({ id: x.id, nom: x.name, driveId: (x.parentReference || {}).driveId }); else if (x.remoteItem && x.remoteItem.folder) out.push({ id: x.remoteItem.id, nom: x.name, driveId: (x.remoteItem.parentReference || {}).driveId }); });
      url = j['@odata.nextLink'] || '';
    }
    return out.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  },
  async creerDossier(parent, nom) { const j = await (await this.api(parent && parent.id ? `${this.item(parent)}/children` : '/me/drive/root/children', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nom, folder: {}, '@microsoft.graph.conflictBehavior': 'rename' }) })).json(); return { id: j.id, nom: j.name, driveId: (j.parentReference || {}).driveId }; },
  async meta(d, chemin) { try { return await (await this.api(`${this.item(d)}:/${this.enc(chemin)}?$select=id,name,eTag,size`)).json(); } catch (e) { if (e && e.introuvable) return null; throw e; } },
  async telecharger(d, id) { const j = await (await this.api(`${this.item({ ...d, id })}?$select=id,@microsoft.graph.downloadUrl`)).json(); const u = j['@microsoft.graph.downloadUrl']; if (!u) throw { autre: true, message: 'Téléchargement refusé par OneDrive.' }; const r = await cloudFetch(u, {}); if (!r.ok) throw await httpErreur(r, 'OneDrive'); return r; },
  async envoyer(d, chemin, contenu, mime, ifMatch, creation) {
    const blob = contenu instanceof Blob ? contenu : new Blob([contenu], { type: mime });
    const h = { ...(ifMatch ? { 'If-Match': ifMatch } : {}) };
    if (blob.size <= 4 * 1024 * 1024) {
      const j = await (await this.api(`${this.item(d)}:/${this.enc(chemin)}:/content${creation ? '?@microsoft.graph.conflictBehavior=fail' : ''}`, { method: 'PUT', headers: { ...h, 'Content-Type': mime || 'application/octet-stream' }, body: blob })).json();
      return j;
    }
    const s = await (await this.api(`${this.item(d)}:/${this.enc(chemin)}:/createUploadSession`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': creation ? 'fail' : 'replace' } }) })).json();
    const T = 320 * 1024 * 12; let pos = 0; let fin = null;
    while (pos < blob.size) {
      const part = blob.slice(pos, Math.min(pos + T, blob.size));
      const r = await cloudFetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${pos}-${pos + part.size - 1}/${blob.size}` }, body: part });
      if (!r.ok && r.status !== 202) throw await httpErreur(r, 'OneDrive'); pos += part.size; if (r.status === 200 || r.status === 201) fin = await r.json();
    }
    return fin || {};
  },
  async infoBase(d) { const m = await this.meta(d, CLOUD_BASE); return m ? { rev: m.eTag, id: m.id } : null; },
  async lireBase(d) { const m = await this.meta(d, CLOUD_BASE); if (!m) return null; const r = await this.telecharger(d, m.id); return { texte: await r.text(), rev: m.eTag }; },
  async ecrireBase(d, texte, rev) {
    try { const j = await this.envoyer(d, CLOUD_BASE, texte, 'application/json', rev || null, !rev); return { rev: j.eTag, ...(texte.length > 2 * 1024 * 1024 ? { averifier: true } : {}) }; } // 0.203.0-alpha.1 : gros fichier, la condition ne vaut qu'au début de l'envoi en morceaux → relu ensuite
    catch (e) { if (e && (e.conflit || /nameAlreadyExists/i.test(e.message || ''))) throw { conflit: true }; throw e; }
  },
  async listerDocs(d) {
    const m = await this.meta(d, 'documents'); if (!m) return {}; const o = {}; let url = `${this.item({ ...d, id: m.id })}/children?$select=id,name&$top=999`;
    while (url) { const j = await (await this.api(url)).json(); (j.value || []).forEach((x) => { o[x.name] = x.id; }); url = j['@odata.nextLink'] || ''; }
    return o;
  },
  async lireDoc(d, ref) { return (await this.telecharger(d, ref)).blob(); },
  _sous: {},
  async sousDossier(d, nom) { const k = `${d.driveId || ''}/${d.id}/${nom}`; if (this._sous[k]) return; const m = await this.meta(d, nom); if (!m) { try { await this.api(`${this.item(d)}/children`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nom, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }) }); } catch (e) { if (!(e && /nameAlreadyExists|conflict/i.test(e.message || '')) && !(e && e.conflit)) throw e; } } this._sous[k] = true; },
  async ecrireDoc(d, nom, blob) { await this.sousDossier(d, 'documents'); const j = await this.envoyer(d, `documents/${nom}`, blob, blob.type || 'application/octet-stream', null, false); return j.id; },
  async remplacerDoc(d, nom, blob) { return this.ecrireDoc(d, nom, blob); }, // 0.124.0-alpha.1 : l'envoi remplace déjà un fichier du même nom
  async ecrireHistorique(d, nom, texte) { await this.sousDossier(d, 'historique'); await this.envoyer(d, `historique/${nom}`, texte, 'application/json', null, false); },
  // 0.125.0-alpha.1 : copies en clair retirées (33g) — suppression OneDrive = corbeille (récupérable)
  async corbeille(d, ref) { await this.api(this.item({ ...d, id: ref }), { method: 'DELETE' }); },
  async listerHistorique(d) {
    const m = await this.meta(d, 'historique'); if (!m) return {}; const o = {}; let url = `${this.item({ ...d, id: m.id })}/children?$select=id,name&$top=999`;
    while (url) { const j = await (await this.api(url)).json(); (j.value || []).forEach((x) => { o[x.name] = x.id; }); url = j['@odata.nextLink'] || ''; }
    return o;
  },
  async lireHistorique(d, ref) { return (await this.telecharger(d, ref)).text(); },
  async remplacerHistorique(d, nom, texte, ref) { await this.corbeille(d, ref); await this.ecrireHistorique(d, nom, texte); },
  // 0.92.0-alpha.1 (audit S-m10) : Microsoft n'offre pas de révocation depuis une page web — le jeton est oublié ici (il expire seul en 24 h),
  // et l'interface dit où retirer l'autorisation dans le compte Microsoft
  deconnecter() { jetonsEcrire('onedrive', null); return { revoque: false, message: 'Jeton OneDrive oublié sur cet appareil. Pour retirer aussi l’autorisation chez Microsoft : votre compte Microsoft › Confidentialité › Applications et services (compte professionnel : myapps.microsoft.com), puis retirez Œnotrack.' }; },
};

/* ---------- Dropbox (API v2) ---------- */
const DBX = {
  id: 'dropbox', nom: 'Dropbox', partages: false, conditionnel: true,
  pret: () => !!cloudConfig().dropbox.appKey, precharger() {},
  connecter() { const c = cloudConfig().dropbox; if (!c.appKey) return Promise.reject({ config: true, message: 'Clé Dropbox à renseigner.' }); return cloudRedirigerPkce('dropbox', 'https://www.dropbox.com/oauth2/authorize', { client_id: c.appKey, token_access_type: 'offline' }); },
  async echanger(code, v) { const c = cloudConfig().dropbox; const j = await jetonForm('https://api.dropboxapi.com/oauth2/token', { code, grant_type: 'authorization_code', client_id: c.appKey, redirect_uri: cloudRetourUrl(), code_verifier: v }); jetonsEcrire('dropbox', { acces: j.access_token, refresh: j.refresh_token, exp: Date.now() + (num(j.expires_in || 14400) - 120) * 1000 }); },
  async jeton() {
    const j = jetonsLire('dropbox'); if (j && j.acces && j.exp > Date.now()) return j.acces;
    if (!j || !j.refresh) throw { auth: true, message: 'Connexion Dropbox à renouveler.' };
    const n = await jetonForm('https://api.dropboxapi.com/oauth2/token', { grant_type: 'refresh_token', refresh_token: j.refresh, client_id: cloudConfig().dropbox.appKey });
    jetonsEcrire('dropbox', { ...j, acces: n.access_token, exp: Date.now() + (num(n.expires_in || 14400) - 120) * 1000 }); return n.access_token;
  },
  arg: (o) => JSON.stringify(o).replace(/[\u007f-￿]/g, (c) => `\\u${(`000${c.charCodeAt(0).toString(16)}`).slice(-4)}`), // en-tête HTTP : ASCII seulement
  async rpc(ep, body) {
    const r = await cloudFetch(`https://api.dropboxapi.com/2/${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body === undefined ? null : body) }, await this.jeton());
    if (!r.ok) { const e = await httpErreur(r, 'Dropbox'); throw e; } return r.json();
  },
  async compte() { const j = await this.rpc('users/get_current_account'); return { nom: (j.name && j.name.display_name) || '', email: j.email || '' }; },
  async dossiers(parent) {
    const out = []; let j = await this.rpc('files/list_folder', { path: (parent && parent.id) || '', include_mounted_folders: true, limit: 500 });
    for (;;) { (j.entries || []).forEach((x) => { if (x['.tag'] === 'folder') out.push({ id: x.path_lower, nom: x.name, chemin: x.path_display }); }); if (!j.has_more || out.length > 2000) break; j = await this.rpc('files/list_folder/continue', { cursor: j.cursor }); }
    return out.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  },
  async creerDossier(parent, nom) { const j = await this.rpc('files/create_folder_v2', { path: `${(parent && parent.id) || ''}/${nom}`, autorename: true }); return { id: j.metadata.path_lower, nom: j.metadata.name, chemin: j.metadata.path_display }; },
  async meta(chemin) { try { return await this.rpc('files/get_metadata', { path: chemin }); } catch (e) { if (e && e.introuvable) return null; throw e; } },
  async telecharger(chemin) { const r = await cloudFetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: { 'Dropbox-API-Arg': this.arg({ path: chemin }) } }, await this.jeton()); if (!r.ok) throw await httpErreur(r, 'Dropbox'); return r; },
  async envoyer(chemin, contenu, mode) {
    const r = await cloudFetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': this.arg({ path: chemin, mode, autorename: false, mute: true, strict_conflict: true }) }, body: contenu }, await this.jeton());
    if (!r.ok) throw await httpErreur(r, 'Dropbox'); return r.json();
  },
  async infoBase(d) { const m = await this.meta(`${d.id}/${CLOUD_BASE}`); return m ? { rev: m.rev } : null; },
  async lireBase(d) { const m = await this.meta(`${d.id}/${CLOUD_BASE}`); if (!m) return null; const r = await this.telecharger(m.path_lower); return { texte: await r.text(), rev: m.rev }; },
  async ecrireBase(d, texte, rev) { const j = await this.envoyer(`${d.id}/${CLOUD_BASE}`, new Blob([texte], { type: 'application/json' }), rev ? { '.tag': 'update', update: rev } : { '.tag': 'add' }); return { rev: j.rev }; },
  async listerDocs(d) {
    const o = {}; let j; try { j = await this.rpc('files/list_folder', { path: `${d.id}/documents`, limit: 2000 }); } catch (e) { if (e && e.introuvable) return o; throw e; }
    for (;;) { (j.entries || []).forEach((x) => { if (x['.tag'] === 'file') o[x.name] = x.path_lower; }); if (!j.has_more) break; j = await this.rpc('files/list_folder/continue', { cursor: j.cursor }); }
    return o;
  },
  async lireDoc(d, ref) { return (await this.telecharger(ref)).blob(); },
  async ecrireDoc(d, nom, blob) { const p = `${d.id}/documents/${nom}`; try { const j = await this.envoyer(p, blob, { '.tag': 'add' }); return j.path_lower; } catch (e) { if (e && e.conflit) return p.toLowerCase(); throw e; } },
  async remplacerDoc(d, nom, blob) { const j = await this.envoyer(`${d.id}/documents/${nom}`, blob, { '.tag': 'overwrite' }); return j.path_lower; }, // 0.124.0-alpha.1
  async ecrireHistorique(d, nom, texte) { await this.envoyer(`${d.id}/historique/${nom}`, new Blob([texte], { type: 'application/json' }), { '.tag': 'overwrite' }); },
  // 0.125.0-alpha.1 : copies en clair retirées (33g) — fichiers supprimés de Dropbox récupérables (environ 30 jours)
  async corbeille(d, ref) { await this.rpc('files/delete_v2', { path: ref }); },
  async listerHistorique(d) {
    const o = {}; let j; try { j = await this.rpc('files/list_folder', { path: `${d.id}/historique`, limit: 2000 }); } catch (e) { if (e && e.introuvable) return o; throw e; }
    for (;;) { (j.entries || []).forEach((x) => { if (x['.tag'] === 'file') o[x.name] = x.path_lower; }); if (!j.has_more) break; j = await this.rpc('files/list_folder/continue', { cursor: j.cursor }); }
    return o;
  },
  async lireHistorique(d, ref) { return (await this.telecharger(ref)).text(); },
  async remplacerHistorique(d, nom, texte, ref) { await this.corbeille(d, ref); await this.ecrireHistorique(d, nom, texte); },
  // 0.92.0-alpha.1 (audit S-m10) : le jeton (et son jeton de renouvellement de longue durée) est révoqué chez Dropbox, puis oublié ici
  async deconnecter() {
    const j = jetonsLire('dropbox'); jetonsEcrire('dropbox', null); if (!j) return { revoque: false };
    try {
      let acces = j.acces && j.exp > Date.now() ? j.acces : '';
      if (!acces && j.refresh) acces = (await jetonForm('https://api.dropboxapi.com/oauth2/token', { grant_type: 'refresh_token', refresh_token: j.refresh, client_id: cloudConfig().dropbox.appKey })).access_token;
      if (!acces) return { revoque: false };
      const r = await cloudFetch('https://api.dropboxapi.com/2/auth/token/revoke', { method: 'POST' }, acces);
      return r.ok ? { revoque: true } : { revoque: false, message: 'Jeton Dropbox oublié sur cet appareil ; Dropbox n’a pas confirmé la révocation : vous pouvez retirer Œnotrack dans Dropbox › Paramètres › Applications.' };
    } catch (e) { return { revoque: false, message: 'Jeton Dropbox oublié sur cet appareil ; la révocation chez Dropbox n’a pas abouti (réseau) : vous pouvez retirer Œnotrack dans Dropbox › Paramètres › Applications.' }; }
  },
};

/* ---------- dossier de l'ordinateur (iCloud Drive, kDrive, pCloud, Google Drive pour ordinateur…) et dossier réseau de l'entreprise
   (serveur interne, NAS, lecteur réseau : 0.34.0-alpha.1) : API File System Access, Chrome / Edge sur ordinateur ----------
   o = { id, nom, cle : clé du lien gardé dans IndexedDB, fenetre : identifiant de la fenêtre de choix (le système y rouvre le dernier
   dossier), verrou : jeton d'écriture (plusieurs postes écrivent dans le même dossier partagé) }. */
const DOSSIER_VERROU = 'oenotrack-verrou.json'; const DOSSIER_VERROU_MS = 30000; // un verrou plus vieux (poste éteint en cours d'écriture) est ignoré
const dossierPause = (ms) => new Promise((res) => setTimeout(res, ms));
function dossierFournisseur(o) {
  return {
    id: o.id, nom: o.nom, partages: false, local: true, h: null,
    pret: () => typeof window.showDirectoryPicker === 'function', precharger() {},
    async connecter() {
      if (typeof window.showDirectoryPicker !== 'function') throw { config: true, message: 'Ce navigateur ne permet pas de choisir un dossier (utilisez Chrome ou Edge sur ordinateur).' };
      let h; try { h = await window.showDirectoryPicker({ id: o.fenetre, mode: 'readwrite' }); } catch (e) { throw { annule: true, message: 'Choix du dossier annulé.' }; }
      this.h = h; try { await sdbRun('lien', 'readwrite', (s) => s.put(h, o.cle)); } catch (e) { /* lien gardé pour cette visite seulement */ }
      return { id: 'local', nom: h.name };
    },
    async poignee(demander) {
      if (!this.h) { try { this.h = (await sdbRun('lien', 'readonly', (s) => s.get(o.cle))) || null; } catch (e) { this.h = null; } }
      if (!this.h) throw { auth: true, message: 'Choisissez à nouveau le dossier.' };
      let p = 'prompt'; try { p = await this.h.queryPermission({ mode: 'readwrite' }); } catch (e) { p = 'prompt'; }
      if (p !== 'granted' && demander) { try { p = await this.h.requestPermission({ mode: 'readwrite' }); } catch (e) { p = 'denied'; } }
      if (p !== 'granted') throw { auth: true, renouveler: true, message: 'Autorisez à nouveau l’accès au dossier (1 clic).' };
      return this.h;
    },
    async renouveler() { await this.poignee(true); return true; },
    async compte() { const h = await this.poignee(false); return { nom: h.name, email: '' }; },
    async dossiers() { return []; }, async creerDossier() { throw { autre: true, message: 'Créez le dossier depuis l’explorateur de fichiers.' }; },
    async fichier(nom, sous, creer) { let d = await this.poignee(false); if (sous) d = await d.getDirectoryHandle(sous, { create: !!creer }); return d.getFileHandle(nom, { create: !!creer }); },
    rev: (f) => `${f.lastModified}:${f.size}`,
    async infoBase() { try { const f = await (await this.fichier(CLOUD_BASE)).getFile(); return { rev: this.rev(f) }; } catch (e) { if (e && e.name === 'NotFoundError') return null; throw e && e.auth ? e : { autre: true, message: (e && e.message) || 'Lecture impossible' }; } },
    async lireBase() { try { const f = await (await this.fichier(CLOUD_BASE)).getFile(); return { texte: await f.text(), rev: this.rev(f) }; } catch (e) { if (e && e.name === 'NotFoundError') return null; throw e && e.auth ? e : { autre: true, message: (e && e.message) || 'Lecture impossible' }; } },
    async ecrire(fh, contenu) { const w = await fh.createWritable(); await w.write(contenu); await w.close(); return fh.getFile(); },
    // jeton d'écriture : posé, relu après un court délai (un autre poste qui écrit au même moment l'aurait remplacé), retiré après l'écriture
    async verrouPrendre() {
      const jeton = `${Date.now().toString(36)}-${oauthEtatAlea().slice(0, 10)}`; // 0.92.0-alpha.1 : tiré par crypto.getRandomValues
      for (let essai = 0; essai < 6; essai += 1) {
        let cur = null; try { cur = JSON.parse(await (await (await this.fichier(DOSSIER_VERROU)).getFile()).text()); } catch (e) { if (e && e.auth) throw e; cur = null; }
        const age = Date.now() - (Number(cur && cur.t) || 0); // 0.38.0-alpha.3 : jeton daté « dans le futur » (horloge d'un poste en avance) : périmé, il ne bloque plus les autres
        if (cur && cur.jeton && age < DOSSIER_VERROU_MS && age > -DOSSIER_VERROU_MS) { await dossierPause(400 + Math.round(Math.random() * 600)); continue; }
        await this.ecrire(await this.fichier(DOSSIER_VERROU, null, true), JSON.stringify({ jeton, t: Date.now(), appareil: (typeof appareilNom === 'function' ? appareilNom() : '') }));
        await dossierPause(o.delaiVerrou != null ? o.delaiVerrou : 250);
        let relu = null; try { relu = JSON.parse(await (await (await this.fichier(DOSSIER_VERROU)).getFile()).text()); } catch (e) { relu = null; }
        if (relu && relu.jeton === jeton) return jeton;
      }
      throw { conflit: true }; // dossier occupé : la synchronisation relit puis réessaie
    },
    async verrouRendre(jeton) { try { const f = await (await this.fichier(DOSSIER_VERROU)).getFile(); const cur = JSON.parse(await f.text()); if (cur && cur.jeton === jeton) await (await this.poignee(false)).removeEntry(DOSSIER_VERROU); } catch (e) { /* déjà retiré ou expiré */ } },
    async ecrireBase(d, texte, rev) {
      const jeton = o.verrou ? await this.verrouPrendre() : null;
      try {
        const cur = await this.infoBase(); if (cur && (rev === null || cur.rev !== rev)) throw { conflit: true };
        // 0.203.0-alpha.1 (audit L2-01) : contrôle refait après l'écriture du fichier provisoire, juste avant qu'il remplace l'ancien
        const fh = await this.fichier(CLOUD_BASE, null, true); const w = await fh.createWritable(); await w.write(texte);
        const c2 = await this.infoBase(); if (cur ? !c2 || c2.rev !== cur.rev : c2 && !/:0$/.test(c2.rev)) { try { await w.abort(); } catch (er) { /* provisoire oublié */ } throw { conflit: true }; }
        await w.close(); return { rev: this.rev(await fh.getFile()) };
      } finally { if (jeton) await this.verrouRendre(jeton); }
    },
    async listerDocs() { const r = {}; try { const d = await (await this.poignee(false)).getDirectoryHandle('documents', { create: true }); for await (const [n, h] of d.entries()) if (h.kind === 'file') r[n] = n; } catch (e) { if (e && e.auth) throw e; } return r; },
    async lireDoc(d, ref) { return (await this.fichier(ref, 'documents')).getFile(); },
    async ecrireDoc(d, nom, blob) { await this.ecrire(await this.fichier(nom, 'documents', true), blob); return nom; },
    async remplacerDoc(d, nom, blob) { return this.ecrireDoc(d, nom, blob); }, // 0.124.0-alpha.1 : l'écriture remplace le fichier
    async ecrireHistorique(d, nom, texte) { await this.ecrire(await this.fichier(nom, 'historique', true), texte); },
    // 0.125.0-alpha.1 : copies en clair retirées (33g) — dossier de l'ordinateur ou du réseau : supprimées (la réécriture remplace)
    async corbeille(d, ref, sous) { let dir = await this.poignee(false); if (sous) dir = await dir.getDirectoryHandle(sous); await dir.removeEntry(ref); },
    async listerHistorique() { const r = {}; try { const d = await (await this.poignee(false)).getDirectoryHandle('historique'); for await (const [n, h] of d.entries()) if (h.kind === 'file') r[n] = n; } catch (e) { if (e && e.auth) throw e; } return r; },
    async lireHistorique(d, ref) { return (await (await this.fichier(ref, 'historique')).getFile()).text(); },
    async remplacerHistorique(d, nom, texte) { await this.ecrireHistorique(d, nom, texte); },
    async deconnecter() { this.h = null; try { await sdbRun('lien', 'readwrite', (s) => s.delete(o.cle)); } catch (e) { /* ignoré */ } },
  };
}
const LOC = dossierFournisseur({ id: 'dossier', nom: 'Dossier de l’ordinateur', cle: 'dossier', fenetre: 'oenotrack' });
const RES = dossierFournisseur({ id: 'reseau', nom: 'Dossier réseau de l’entreprise', cle: 'reseau', fenetre: 'oenotrack-reseau', verrou: true });
const CLOUD_FOURNISSEURS = { google: GD, onedrive: MS, dropbox: DBX, dossier: LOC, reseau: RES };
