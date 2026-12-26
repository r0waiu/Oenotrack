// 0.95.0-alpha.1 : connexion Google permanente par le relais du site — « Se connecter » passe par la page de Google (code + PKCE), le
// relais échange le code (jeton de renouvellement gardé dans le coffre), Sauvegarde & Drive dit « Connexion permanente » ; jeton expiré :
// aucune fenêtre au clic, aucun bandeau, renouvelé seul par le relais à la synchronisation ; modification d'un autre appareil reçue ;
// relais sans secret : connexion d'une heure proposée à l'ancienne (« Rester connecté en permanence » absent) ; anglais.
import { open } from './ui.mjs';
import { services } from './mocks-cloud.mjs';
const init = () => { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com', relais: 'api/google-jeton' } })); };
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };

async function essai(pret) {
  const S = services(); const R = { etat: 0, code: [], refresh: 0, gis: 0, auth: null };
  const routes = async (route, u) => {
    const req = route.request();
    if (u.startsWith('https://app.test/api/google-jeton')) {
      const c = JSON.parse(req.postData() || '{}'); const rep = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (c.grant_type === 'etat') { R.etat += 1; return rep({ pret }), true; }
      if (c.grant_type === 'authorization_code') { R.code.push(c); return rep({ access_token: 'g-tok-r', refresh_token: 'g-ref', expires_in: 3599, scope: 'https://www.googleapis.com/auth/drive.file' }), true; }
      if (c.grant_type === 'refresh_token') { R.refresh += 1; return rep({ access_token: 'g-tok-r', expires_in: 3599 }), true; }
      return route.fulfill({ status: 400, body: '{}' }), true;
    }
    if (u.startsWith('https://accounts.google.com/o/oauth2/v2/auth')) {
      const q = new URL(u).searchParams; R.auth = Object.fromEntries(q);
      await route.fulfill({ status: 200, headers: { 'content-type': 'text/html' }, body: `<!doctype html><title>Google</title><script>location.replace(${JSON.stringify(`${q.get('redirect_uri')}?code=g-code&state=${encodeURIComponent(q.get('state'))}&scope=${encodeURIComponent(q.get('scope'))}`)})</script>` }); return true;
    }
    if (u.startsWith('https://accounts.google.com/gsi/client')) R.gis += 1;
    return S.routes(route, u);
  };
  const o = await open({ reel: true, https: true, routes, init }); const { page } = o; const top = () => page.locator('.overlay').last();
  const sauvegarde = async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.click('main button:has-text("Sauvegarde")'); await page.waitForTimeout(500); };
  await sauvegarde();
  ok(`relais ${pret ? 'prêt' : 'sans secret'} : demandé au chargement (POST « etat »)`, R.etat >= 1, R.etat);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(2500);
  if (pret) {
    ok('« Se connecter » : page de Google (accès hors ligne, accord redemandé, code + PKCE, accès réduit)', R.auth && R.auth.access_type === 'offline' && R.auth.prompt === 'consent' && R.auth.response_type === 'code' && R.auth.code_challenge_method === 'S256' && /drive\.file$/.test(R.auth.scope), JSON.stringify(R.auth));
    // l'application entière est rechargée au retour de Google : attente de l'état, pas d'une durée (machine chargée)
    { const t0 = Date.now(); while (/code=/.test(page.url()) && Date.now() - t0 < 15000) await page.waitForTimeout(200); console.log(`  retour en ${Date.now() - t0} ms`); }
    ok('retour sur Œnotrack : code échangé par le relais (vérificateur PKCE, adresse de retour), adresse nettoyée', R.code.length === 1 && R.code[0].code === 'g-code' && R.code[0].code_verifier && R.code[0].redirect_uri === 'https://app.test/' && !/code=/.test(page.url()), page.url());
  } else ok('relais sans secret : fenêtre de Google comme avant (aucune page de Google)', !R.auth && R.code.length === 0);
  await top().locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Domaine'); await top().locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(1800);
  ok('Google Drive relié et synchronisé', !!S.gBase());
  if (!pret) {
    await sauvegarde(); ok('relais sans secret : pas de « connexion permanente » proposée', (await page.locator('[data-cloud-durable]').count()) === 0);
    await o.browser.close(); return;
  }
  await sauvegarde(); const carte = page.locator('[data-cloud-durable]');
  ok('Sauvegarde & Drive : « Connexion permanente » dite', (await carte.getAttribute('data-cloud-durable')) === 'oui' && /Connexion permanente/.test(await carte.innerText()));
  ok('jeton de renouvellement gardé dans le coffre (jamais en clair dans le navigateur)', await page.evaluate(() => !!(jetonsLire('google') || {}).refresh && !/g-ref/.test(localStorage.__brut('oenotrack-cloud-jetons') || '') && !/g-ref/.test(localStorage.__brut('oenotrack-coffre-secrets') || '')));
  // une heure plus tard : jeton expiré → un clic n'ouvre aucune fenêtre ; la synchronisation renouvelle seule et reçoit
  const gis0 = R.gis; await page.evaluate(() => { const g = jetonsLire('google'); g.exp = 0; jetonsEcrire('google', g); });
  S.gModifier((d) => { d.contenants.find((c) => c.nom === 'Cuve 05').nom = 'Cuve 05 (sans reconnexion)'; });
  await page.click('#tab-cuverie'); await page.waitForTimeout(400);
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(2500);
  ok('jeton expiré : aucune fenêtre de Google au clic, renouvelé seul par le relais', R.refresh >= 1 && R.gis === gis0 && await page.evaluate(() => (jetonsLire('google') || {}).exp > Date.now()), `${R.refresh} ${R.gis - gis0}`);
  ok('… aucun bandeau « connexion à renouveler », modification de l’autre appareil reçue', (await page.locator('[data-cloud-bandeau]').count()) === 0 && (await page.locator('body').innerText()).includes('Cuve 05 (sans reconnexion)'));
  await page.waitForTimeout(31000);
  ok('… toujours aucun bandeau après la vérification des 30 s', (await page.locator('[data-cloud-bandeau]').count()) === 0);
  // anglais
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
  await sauvegarde().catch(() => null); await page.click('main button:has-text("Backup")').catch(() => null); await page.waitForTimeout(600);
  ok('anglais : « Permanent connection »', /Permanent connection/.test(await page.locator('[data-cloud-durable]').innerText().catch(() => '')));
  const vraies = o.errors.filter((x) => !/Failed to load resource/.test(x));
  ok('aucune erreur en console', vraies.length === 0, vraies.join(' | '));
  await o.browser.close();
}
await essai(true);
await essai(false);
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt168 : tout est passé');
process.exitCode = ko ? 1 : 0;
