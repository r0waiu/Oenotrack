/* ============ RELAIS DE CONNEXION GOOGLE (0.95.0-alpha.1) : Cloudflare Pages Function, site officiel ============
   Google ne donne un jeton de renouvellement (« refresh token ») qu'à qui présente le secret de l'application (« client secret »),
   qu'une page web ne peut pas garder. Ce relais, et lui seul, le garde : variable secrète GOOGLE_CLIENT_SECRET du projet Cloudflare
   Pages (jamais dans le dépôt). Il fait trois choses, toutes en POST depuis Œnotrack (même adresse) :
     { grant_type: 'etat' }                                            → { pret } (secret posé ou non) ;
     { grant_type: 'authorization_code', code, code_verifier, redirect_uri, client_id } → jetons de Google (code + PKCE) ;
     { grant_type: 'refresh_token', refresh_token, client_id }         → nouveau jeton d'accès ;
     { grant_type: 'revoke', token }                                    → autorisation retirée chez Google.
   Il ne garde rien, n'écrit rien, ne voit aucune donnée de l'exploitation : le jeton de renouvellement reste dans le coffre chiffré de
   l'appareil, et les fichiers vont directement du navigateur à Google Drive. Un autre hébergement sans ce relais garde la connexion
   d'une heure renouvelée au premier clic (Google Identity Services). */

const GOOGLE_JETON = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOQUER = 'https://oauth2.googleapis.com/revoke';
const TAILLE_MAX = 8192; // octets d'une demande
const CHAMPS_RENDUS = ['access_token', 'expires_in', 'refresh_token', 'scope', 'token_type', 'error', 'error_description'];

const reponse = (corps, statut = 200) => new Response(JSON.stringify(corps), {
  status: statut,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' },
});
const refus = (message, statut = 400) => reponse({ error: 'demande_refusee', error_description: message }, statut);
const texte = (v, max) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : '');

// seule une page du même site peut s'en servir (le navigateur envoie toujours « Origin » avec un POST)
function origineAdmise(request) {
  const origine = request.headers.get('Origin'); if (!origine) return false;
  try { return origine === new URL(request.url).origin; } catch (e) { return false; }
}

async function versGoogle(url, champs) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(champs).toString() }); }
  catch (e) { return refus('Google ne répond pas.', 502); }
  if (url === GOOGLE_REVOQUER) return reponse({ revoque: r.ok }, r.ok ? 200 : 400);
  let j = {}; try { j = await r.json(); } catch (e) { j = {}; }
  const sortie = {}; CHAMPS_RENDUS.forEach((k) => { if (j[k] !== undefined) sortie[k] = j[k]; });
  return reponse(sortie, r.status >= 500 ? 502 : r.status);
}

export async function onRequestPost({ request, env }) {
  if (!origineAdmise(request)) return refus('Origine non admise.', 403);
  const longueur = Number(request.headers.get('Content-Length') || 0); if (longueur > TAILLE_MAX) return refus('Demande trop longue.', 413);
  let d; try { const t = await request.text(); if (t.length > TAILLE_MAX) return refus('Demande trop longue.', 413); d = JSON.parse(t); } catch (e) { return refus('Demande illisible.'); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return refus('Demande illisible.');
  const secret = env && env.GOOGLE_CLIENT_SECRET;
  if (d.grant_type === 'etat') return reponse({ pret: !!secret });
  if (!secret) return refus('Relais non configuré (secret Google absent).', 503);
  const clientId = (env.GOOGLE_CLIENT_ID || '').trim() || texte(d.client_id, 200);
  if (d.grant_type !== 'revoke' && !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId)) return refus('Identifiant Google invalide.');
  if (d.grant_type === 'authorization_code') {
    const code = texte(d.code, 2048); const verif = texte(d.code_verifier, 200); const retour = texte(d.redirect_uri, 500);
    if (!code || !/^[\w.~-]{43,128}$/.test(verif)) return refus('Code de connexion invalide.');
    // le retour de Google doit être une page de ce site (sinon le code aurait été demandé par une autre page)
    let ok = false; try { ok = new URL(retour).origin === new URL(request.url).origin; } catch (e) { ok = false; }
    if (!ok) return refus('Adresse de retour non admise.');
    return versGoogle(GOOGLE_JETON, { grant_type: 'authorization_code', code, code_verifier: verif, redirect_uri: retour, client_id: clientId, client_secret: secret });
  }
  if (d.grant_type === 'refresh_token') {
    const rt = texte(d.refresh_token, 2048); if (!rt) return refus('Jeton de renouvellement absent.');
    return versGoogle(GOOGLE_JETON, { grant_type: 'refresh_token', refresh_token: rt, client_id: clientId, client_secret: secret });
  }
  if (d.grant_type === 'revoke') {
    const tk = texte(d.token, 2048); if (!tk) return refus('Jeton absent.');
    return versGoogle(GOOGLE_REVOQUER, { token: tk });
  }
  return refus('Demande inconnue.');
}

// toute autre méthode : rien (le relais ne se consulte pas par une simple adresse)
export async function onRequest() { return refus('Méthode non admise.', 405); }
