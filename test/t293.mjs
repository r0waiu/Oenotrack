// 0.201.0-alpha.1 (lot B) : balance reliée — écran d'essai de Pressoir › ⚙ Réglages, poids en direct dans le formulaire de pesée,
// « ⤓ Prendre » (poids brut, puis tare ; jamais d'office), trace « lu sur la balance », balance muette, erreur de lecture, port libéré.
// Aucune balance réelle : navigator.serial est simulé dans la page (port factice, trames fictives écrites pour ce test).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
// port série factice : window.__balanceFaux.envoyer(texte), .erreur(nom, fatale) ; l'accord du navigateur survit au rechargement (sessionStorage)
const FAUX = () => {
  const F = window.__balanceFaux = { ouvertures: [], ecrits: [], demandes: 0, fermetures: 0, accordes: [] };
  const p = F.port = { ouvert: false, ctl: null, readable: null, writable: null, getInfo: () => ({ usbVendorId: 0x0403, usbProductId: 0x6001 }),
    neuf: () => { p.readable = new ReadableStream({ start(c) { p.ctl = c; } }); },
    open: async (o) => { if (p.ouvert) { const e = new Error('ouvert'); e.name = 'InvalidStateError'; throw e; } p.ouvert = true; F.ouvertures.push(o); p.neuf(); p.writable = new WritableStream({ write(ch) { F.ecrits.push([...ch]); } }); },
    close: async () => { p.ouvert = false; F.fermetures += 1; p.readable = null; p.writable = null; },
    forget: async () => { F.accordes = []; try { sessionStorage.removeItem('faux-accord'); } catch (e) { /* */ } } };
  try { if (sessionStorage.getItem('faux-accord')) F.accordes = [p]; } catch (e) { /* */ }
  F.envoyer = (t) => { p.ctl.enqueue(new Uint8Array([...t].map((c) => c.charCodeAt(0)))); };
  F.erreur = (nom, fatale) => { const e = new Error('lecture'); e.name = nom; const c = p.ctl; if (fatale) p.readable = null; else p.neuf(); c.error(e); };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { getPorts: async () => F.accordes, requestPort: async () => { F.demandes += 1; F.accordes = [p]; try { sessionStorage.setItem('faux-accord', '1'); } catch (e) { /* */ } return p; }, addEventListener() {}, removeEventListener() {} } });
};
const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const faux = (page, fn, ...a) => page.evaluate(([f, args]) => { const F = window.__balanceFaux; return f === 'lire' ? { ouvertures: F.ouvertures, ecrits: F.ecrits, demandes: F.demandes, fermetures: F.fermetures, ouvert: F.port.ouvert } : F[f](...args); }, [fn, a]);
const w = (page, ms) => page.waitForTimeout(ms);
const reglages = async (page) => { await page.click('#tab-pressoir'); await w(page, 600); await page.locator('main [data-subnav-reglages], main .subtab:has-text("Réglages"), main .subtab:has-text("Settings")').first().click(); await w(page, 600); await page.locator('[data-balance-reglages]').scrollIntoViewIfNeeded(); };
const pesees = async (page) => { await page.locator('main .subtab', { hasText: /Pesées|Weighings/ }).first().click(); await w(page, 500); };
{ // ---------- 1. au bureau : écran d'essai, réglage enregistré, poids en direct, « Prendre »
const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: FAUX }); page.setDefaultTimeout(12000);
const db0 = JSON.stringify(await lireDb(page));
await reglages(page); const B = page.locator('[data-balance-reglages]');
ok('1. Pressoir › Réglages : « Balance reliée », non réglée, mentions dites', await B.count() === 1 && await page.locator('[data-balance-reglages="inactif"]').count() === 1 && /Non étalonné par Œnotrack/.test(await B.innerText()) && /à vérifier sur votre balance/.test(await B.locator('[data-balance-a-verifier]').innerText()) && await B.locator('[data-balance-sans-serie]').count() === 0, (await B.innerText()).slice(0, 300));
// ligne tapée, sans balance
await B.locator('[data-balance-ligne-essai]').fill('ST,GS,+001234.5kg'); await w(page, 300);
ok('1. ligne tapée : poids compris sans balance', await B.locator('[data-balance-ligne-resultat="1234.5"]').count() === 1 && /stable/.test(await B.locator('[data-balance-ligne-resultat]').innerText()), await B.locator('[data-balance-ligne-resultat]').innerText().catch(() => ''));
await B.locator('[data-balance-ligne-essai]').fill('12:30 4320'); await w(page, 300); ok('1. ligne à plusieurs nombres : signalée', /plusieurs nombres/.test(await B.locator('[data-balance-ligne-resultat]').innerText()));
await B.locator('[data-balance-ligne-essai]').fill('');
// sans port : refus dit, rien d'ouvert
await B.locator('[data-balance-essayer]').click(); await w(page, 500);
ok('1. « Essayer » sans port : refus sous le port, rien d’ouvert, aucune fenêtre du navigateur', await B.locator('[data-balance-erreur="port"]').count() === 1 && (await faux(page, 'lire')).ouvertures.length === 0 && (await faux(page, 'lire')).demandes === 0);
await B.locator('[data-balance-port-choisir]').click(); await w(page, 400);
ok('1. « Choisir le port… » : accord demandé une fois, port retenu', (await faux(page, 'lire')).demandes === 1 && await B.locator('[data-balance-port="usb:0403:6001"]').count() === 1 && /USB 0403:6001/.test(await B.locator('[data-balance-port]').innerText()));
await B.getByLabel('Vitesse', { exact: true }).selectOption('4800'); await B.getByLabel('Bits de données', { exact: true }).selectOption('7'); await B.getByLabel('Parité', { exact: true }).selectOption('even');
await B.locator('[data-balance-avances] > summary').click(); await B.locator('[data-balance-muet]').fill('1'); await B.locator('[data-balance-portee-max]').fill('30000');
await B.locator('[data-balance-essayer]').click(); await w(page, 700);
{ const F = await faux(page, 'lire'); const o = F.ouvertures[0] || {}; ok('1. port ouvert avec les réglages de l’écran, pas encore enregistrés', F.ouvertures.length === 1 && o.baudRate === 4800 && o.dataBits === 7 && o.parity === 'even' && o.stopBits === 1, o); }
ok('1. … rien n’est encore gardé sur l’appareil', await page.evaluate(() => localStorage.getItem('oenotrack-balance')) === null && await B.locator('[data-balance-essai="lecture"][data-balance-essai-etat="attente"]').count() === 1, await B.locator('[data-balance-essai]').getAttribute('data-balance-essai-etat'));
await faux(page, 'envoyer', '  4320 kg\r\n'); await w(page, 300);
ok('1. première ligne : poids compris, pas encore stable (la trame ne le dit pas)', await B.locator('[data-balance-essai-poids="4320"]').count() === 1 && /instable/.test(await B.locator('[data-balance-essai]').innerText()) && await B.locator('[data-balance-ligne]').count() === 1, await B.locator('[data-balance-essai]').innerText());
{ const t = await B.locator('[data-balance-ligne]').first().innerText(); ok('1. ligne brute en texte et en hexadécimal', /4320 kg/.test(t) && /20 20 34 33 32 30 20 6B 67/.test(t) && /non dit par la trame/.test(t), t); }
await faux(page, 'envoyer', '  4320 kg\r\n  43'); await w(page, 150); await faux(page, 'envoyer', '20 kg\r\n'); await w(page, 300);
{ const t = await B.locator('[data-balance-essai] .flex').first().innerText(); ok('1. trois lectures égales, dont une reçue en deux morceaux : stable', await B.locator('[data-balance-lignes="3"]').count() === 1 && /stable/.test(t) && !/instable/.test(t), t); }
await page.screenshot({ path: SC + '/shots/t293-essai.png' });
await w(page, 1800); ok('1. plus rien pendant le délai réglé : « balance muette »', await B.locator('[data-balance-essai-etat="muette"]').count() === 1 && /balance muette/.test(await B.locator('[data-balance-essai]').innerText()));
await faux(page, 'erreur', 'FramingError', false); await w(page, 300);
ok('1. trame mal reçue : dite, la lecture continue', /Trame mal reçue/.test(await B.locator('[data-balance-essai]').innerText()) && await B.locator('[data-balance-essai="lecture"]').count() === 1);
await faux(page, 'envoyer', '  4325 kg\r\n'); await w(page, 300); ok('1. … et le poids suivant est lu', await B.locator('[data-balance-essai-poids="4325"]').count() === 1);
// autre format, sans enregistrer
await B.locator('[data-balance-arreter]').click(); await w(page, 500); ok('1. « Arrêter » : port fermé', (await faux(page, 'lire')).ouvert === false && (await faux(page, 'lire')).fermetures === 1 && await B.locator('[data-balance-essai="arret"]').count() === 1);
await B.getByLabel('Format de la trame', { exact: true }).selectOption('virgules'); await B.locator('[data-balance-essayer]').click(); await w(page, 600);
await faux(page, 'envoyer', 'US,NT,-000012.5kg\r\nXX\r\n'); await w(page, 300);
ok('1. format à virgules : ligne illisible montrée, sans poids inventé', await B.locator('[data-balance-essai-etat="illisible"]').count() === 1 && await B.locator('[data-balance-lignes="2"]').count() === 1, await B.locator('[data-balance-essai]').getAttribute('data-balance-essai-etat'));
await faux(page, 'envoyer', 'US,NT,-000012.5kg\r\n'); await w(page, 300);
ok('1. … poids négatif, instable, net', await B.locator('[data-balance-essai-poids="-12.5"]').count() === 1 && /instable/.test(await B.locator('[data-balance-essai]').innerText()) && /net/.test(await B.locator('[data-balance-essai] .flex').first().innerText()));
await faux(page, 'erreur', 'NetworkError', true); await w(page, 500);
ok('1. câble débranché : « liaison coupée », port libéré', await B.locator('[data-balance-essai="erreur"]').count() === 1 && /liaison coupée/.test(await B.locator('[data-balance-essai]').innerText()) && (await faux(page, 'lire')).ouvert === false);
await B.locator('[data-balance-arreter]').click(); await w(page, 300);
// réglage refusé, puis enregistré
await B.locator('[data-balance-commande]').fill('é'); await B.locator('[data-balance-enregistrer]').click(); await w(page, 300);
ok('1. commande illisible : refus sous le champ, rien d’enregistré', await B.locator('[data-balance-erreur="commande"]').count() === 1 && await page.evaluate(() => localStorage.getItem('oenotrack-balance')) === null);
await B.locator('[data-balance-commande]').fill(''); await B.locator('[data-balance-actif] input').check(); await B.locator('[data-balance-enregistrer]').click(); await w(page, 500);
{ const r = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-balance') || 'null')); ok('1. « Enregistrer ce réglage » : gardé sur cet appareil, rien dans la base', !!r && r.actif === true && r.vitesse === 4800 && r.bits === 7 && r.parite === 'even' && r.format === 'virgules' && r.muetMs === 1000 && r.porteeMax === 30000 && r.port.cle === 'usb:0403:6001' && JSON.stringify(await lireDb(page)) === db0 && await page.locator('[data-balance-reglages="actif"]').count() === 1, r); }
// ---------- formulaire de pesée
await pesees(page); const n0 = (await lireDb(page)).ops.length; const F = page.locator('[role=dialog]').first();
await page.locator('[data-nouvelle-pesee]').click(); await w(page, 900); const D = F.locator('[data-balance-bandeau]');
const { fermetures: ferm0, ouvertures: { length: ouv0 } } = await faux(page, 'lire');
{ const X = await faux(page, 'lire'); const o = X.ouvertures[X.ouvertures.length - 1]; ok('2. formulaire ouvert : port rouvert seul (accord déjà donné), avec le réglage enregistré', await D.count() === 1 && X.demandes === 1 && X.ouvert === true && o.baudRate === 4800 && await F.locator('[data-balance-bandeau="attente"]').count() === 1, [X.demandes, o, await D.getAttribute('data-balance-bandeau').catch(() => '')]); }
ok('2. « Prendre » grisé tant qu’aucun poids n’est lu', await D.locator('[data-balance-prendre]').isDisabled());
await faux(page, 'envoyer', 'ST,GS,+004320.0kg\r\n'); await w(page, 400);
ok('2. poids en direct, stable ; rien n’est reporté d’office', await F.locator('[data-balance-bandeau="poids"][data-balance-poids="4320"][data-balance-stable="oui"]').count() === 1 && /4\s?320 kg/.test(await D.locator('[data-balance-direct]').innerText()) && await F.locator('[data-brut]').inputValue() === '' && await D.locator('[data-balance-cible="brut"]').count() === 1, await D.innerText());
await page.screenshot({ path: SC + '/shots/t293-bandeau.png' });
await faux(page, 'envoyer', 'ST,GS,+004320.0kg\r\n'); await w(page, 200); await D.locator('[data-balance-prendre]').click(); await w(page, 400);
ok('2. « Prendre » : poids brut rempli, mention, la cible passe à la tare', /^4\s?320$/.test(await F.locator('[data-brut]').inputValue()) && await D.locator('[data-pesee-lu-form="brut"]').count() === 1 && await D.locator('[data-balance-cible="tare"]').count() === 1 && await D.locator('[data-balance-vers="tare"][aria-pressed="true"]').count() === 1, [await F.locator('[data-brut]').inputValue(), await D.getAttribute('data-balance-cible')]);
await faux(page, 'envoyer', 'US,GS,+000320.0kg\r\n'); await w(page, 400);
await D.locator('[data-balance-prendre]').click(); await w(page, 500);
ok('2. poids instable : « Prendre » demande confirmation', await page.locator('[data-balance-confirmer]').count() === 1 && /pas stable/.test(await page.locator('[data-balance-confirmer]').innerText()) && /320 kg/.test(await page.locator('[data-balance-confirmer]').innerText()));
await page.locator('[data-cfm-annuler]').click(); await w(page, 400); ok('2. … annulée : la tare reste vide', await F.locator('[data-tare]').inputValue() === '');
await faux(page, 'envoyer', 'US,GS,+000320.0kg\r\n'); await w(page, 200); await D.locator('[data-balance-prendre]').click(); await w(page, 500); await page.locator('[data-cfm-ok]').click(); await w(page, 500);
ok('2. … confirmée : tare remplie, poids net calculé', await F.locator('[data-tare]').inputValue() === '320' && /4\s?000 kg/.test(await F.locator('[data-net]').innerText()) && await D.locator('[data-pesee-lu-form="brut tare"]').count() === 1, [await F.locator('[data-tare]').inputValue()]);
await F.locator('[data-tare]').fill('300'); await w(page, 300);
ok('2. tare retapée à la main : sa mention tombe, celle du poids brut reste', await D.locator('[data-pesee-lu-form="brut"]').count() === 1 && /4\s?020 kg/.test(await F.locator('[data-net]').innerText()));
await F.locator('[data-peser-suivante]').click(); await w(page, 1000);
{ const d = await lireDb(page); const o = d.ops[d.ops.length - 1]; ok('2. « Peser et suivante » : pesée enregistrée avec la trace du poids brut seulement', d.ops.length === n0 + 1 && o.kg === 4020 && o.pesee.brutKg === 4320 && o.pesee.tareKg === 300 && JSON.stringify(o.pesee.lu) === '{"brut":true}', o.pesee); }
{ const X = await faux(page, 'lire'); ok('2. le formulaire reste ouvert, la lecture continue sur le même port', await F.locator('[data-quai-derniere]').count() === 1 && X.ouvert === true && X.fermetures === ferm0 && X.ouvertures.length === ouv0 && await F.locator('[data-brut]').inputValue() === '' && await F.locator('[data-tare]').inputValue() === '300' && await D.locator('[data-pesee-lu-form]').count() === 0, [X.fermetures, X.ouvert]); }
await faux(page, 'envoyer', 'ST,GS,-000010.0kg\r\n'); await w(page, 400); await D.locator('[data-balance-vers="brut"]').click(); await D.locator('[data-balance-prendre]').click(); await w(page, 500);
ok('2. poids négatif : confirmation demandée', await page.locator('[data-balance-confirmer]').count() === 1 && /négatif/.test(await page.locator('[data-balance-confirmer]').innerText())); await page.locator('[data-cfm-annuler]').click(); await w(page, 300);
await faux(page, 'envoyer', 'ST,GS,+031000.0kg\r\n'); await w(page, 250); await D.locator('[data-balance-prendre]').click(); await w(page, 500);
ok('2. poids hors de la portée réglée : confirmation demandée', await page.locator('[data-balance-confirmer]').count() === 1 && /hors de la portée/.test(await page.locator('[data-balance-confirmer]').innerText())); await page.locator('[data-cfm-annuler]').click(); await w(page, 300);
await w(page, 1700); ok('2. balance muette : dite, « Prendre » grisé, aucun poids gardé à l’écran', await F.locator('[data-balance-bandeau="muette"][data-balance-poids=""]').count() === 1 && await D.locator('[data-balance-prendre]').isDisabled() && await F.locator('[data-brut]').inputValue() === '');
await faux(page, 'erreur', 'NetworkError', true); await w(page, 600);
ok('2. erreur de lecture : « liaison coupée » et « Réessayer », la saisie reste possible', await F.locator('[data-balance-bandeau="erreur"]').count() === 1 && await D.locator('[data-balance-reessayer]').count() === 1 && (await faux(page, 'lire')).ouvert === false);
await F.locator('[data-brut]').fill('5000'); await F.locator('[data-tare]').fill('400');
await D.locator('[data-balance-reessayer]').click(); await w(page, 700); ok('2. « Réessayer » rouvre le port', (await faux(page, 'lire')).ouvert === true && await F.locator('[data-balance-bandeau="attente"]').count() === 1);
await F.locator('button', { hasText: 'Peser et valider' }).click(); await w(page, 1000);
{ const d = await lireDb(page); const o = d.ops.filter((x) => x.type === 'apport').slice(-1)[0]; const X = await faux(page, 'lire'); ok('2. pesée tapée à la main : enregistrée sans trace ; formulaire fermé : port libéré', d.ops.length >= n0 + 2 && o.pesee.brutKg === 5000 && o.pesee.lu === undefined && X.ouvert === false, [o.pesee, X.ouvert]); }
for (let i = 0; i < 4 && await page.locator('[role=dialog]').count(); i++) { await page.keyboard.press('Escape'); await w(page, 300); }
ok('2. registre des pesées : petite mention « lu sur la balance »', await page.locator('main [data-pesee-lu="brut"]').count() === 1 && /lu sur la balance/.test(await page.locator('main [data-pesee-lu]').first().innerText()));
{ const L = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const o = d.ops.filter((x) => x.type === 'apport' && x.pesee && x.pesee.lu)[0]; return registrePeseesLignes(d, Number(o.date.slice(0, 4))).filter((r) => /lu sur la balance/.test(r.join('|'))).length; }); ok('2. … et au registre exporté', L === 1, L); }
await page.screenshot({ path: SC + '/shots/t293-registre.png' });
// rechargement : accord gardé par le navigateur, reconnexion à l'ouverture du formulaire
await page.reload(); await w(page, 1800); await page.click('#tab-pressoir'); await w(page, 600); await pesees(page); await page.locator('[data-nouvelle-pesee]').click(); await w(page, 900);
{ const X = await faux(page, 'lire'); ok('3. après rechargement : port rouvert sans redemander l’accord', X.demandes === 0 && X.ouvert === true && X.ouvertures.length === 1 && X.ouvertures[0].baudRate === 4800, X); }
await faux(page, 'envoyer', 'ST,GS,+002000.0kg\r\n'); await w(page, 400); ok('3. poids en direct', await page.locator('[data-balance-bandeau="poids"][data-balance-poids="2000"]').count() === 1);
await page.keyboard.press('Escape'); await w(page, 500); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await w(page, 400); }
for (let i = 0; i < 3 && await page.locator('[role=dialog]').count(); i++) { await page.keyboard.press('Escape'); await w(page, 300); }
await w(page, 500); ok('3. formulaire fermé : lecture arrêtée, port libéré', (await faux(page, 'lire')).ouvert === false && (await faux(page, 'lire')).fermetures === 1, await faux(page, 'lire'));
// recherche des réglages et guide
{ const R = await page.evaluate(() => ({ r: RECHERCHE_REGLAGES.some((x) => x.r === 'reglages-pressoir' && /Balance reliée/.test(x.l)), g: (GUIDES.find((g) => g.id === 'balance-reliee') || { etapes: [] }).etapes.length, purge: APPAREIL_PREFS_PURGE.includes('oenotrack-balance') })); ok('3. recherche des réglages, guide, clé effacée par la réinitialisation', R.r && R.g >= 3 && R.g <= 5 && R.purge, R); }
await page.locator('[data-recherche-globale] input').first().fill('balance reliée'); await w(page, 1000);
{ const O = await page.locator('[data-recherche-globale] [role=option]').allInnerTexts(); ok('3. recherche de l’en-tête : « Balance reliée »', O.some((x) => /Balance reliée/.test(x)), O.slice(0, 5)); }
await page.keyboard.press('Escape');
// oublier le réglage
await reglages(page); await page.locator('[data-balance-oublier]').click(); await w(page, 500);
ok('3. « Oublier ce réglage » : plus rien sur l’appareil', await page.evaluate(() => localStorage.getItem('oenotrack-balance')) === null && await page.locator('[data-balance-reglages="inactif"]').count() === 1);
ok('1-3. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
{ // ---------- 4. balance qui ne parle que sur demande ; anglais au téléphone
const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, init: FAUX }); page.setDefaultTimeout(12000);
await page.evaluate(() => { sessionStorage.setItem('faux-accord', '1'); localStorage.setItem('oenotrack-langue', 'en'); localStorage.setItem('oenotrack-balance', JSON.stringify({ actif: true, vitesse: 9600, format: 'general', commande: 'P<CR><LF>', demandeMs: 300, muetMs: 3000, stableN: 2, port: { cle: 'usb:0403:6001', nom: 'USB 0403:6001' } })); });
await page.reload(); await w(page, 1800); await page.click('#tab-pressoir'); await w(page, 700); if (await page.locator('main .subtab', { hasText: /Weighings|Pesées/ }).count()) await pesees(page);
await page.locator('[data-nouvelle-pesee]').click(); await w(page, 1200); const F = page.locator('[role=dialog]').first(); const D = F.locator('[data-balance-bandeau]');
{ const X = await faux(page, 'lire'); ok('4. demande du poids envoyée à intervalle régulier', X.ecrits.length >= 2 && JSON.stringify(X.ecrits[0]) === '[80,13,10]', X.ecrits.slice(0, 3)); }
await faux(page, 'envoyer', '  1250.5 kg\r\n'); await w(page, 250); await faux(page, 'envoyer', '  1250.5 kg\r\n'); await w(page, 400);
{ const t = await D.innerText(); ok('4. téléphone, en anglais : bandeau traduit, nombre à la forme de la langue', /Scale:/.test(t) && /1[\s,]?250\.5 kg/.test(t) && /stable/.test(t) && /Take/.test(t) && /Gross weight/.test(t) && /Not calibrated by Œnotrack/.test(t) && !/Balance|Prendre|Poids/.test(t), t); }
ok('4. le bandeau ne dépasse pas de l’écran et ne recouvre rien', await page.evaluate(() => { const b = document.querySelector('[data-balance-bandeau]'); const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1 && getComputedStyle(b).position === 'static' && document.documentElement.scrollWidth <= 391; }));
await D.scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t293-tel.png' });
await D.locator('[data-balance-prendre]').click(); await w(page, 500);
ok('4. « Take » : poids brut rempli', /1[\s,]?250\.5/.test(await F.locator('[data-brut]').inputValue()) && await D.locator('[data-pesee-lu-form="brut"]').count() === 1, await F.locator('[data-brut]').inputValue());
ok('4. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
{ // ---------- 5. navigateur sans port série : dit en clair, la saisie à la main reste
const { browser, page, errors } = await open({ viewport: { width: 1300, height: 950 } }); page.setDefaultTimeout(12000);
ok('5. navigateur d’essai sans port série', await page.evaluate(() => !navigator.serial));
await reglages(page); const B = page.locator('[data-balance-reglages]');
ok('5. réglages : dit en clair, ni port à choisir ni essai du port ; la ligne tapée reste', await B.locator('[data-balance-sans-serie]').count() === 1 && /Chrome ou Edge/.test(await B.locator('[data-balance-sans-serie]').innerText()) && await B.locator('[data-balance-port-choisir]').count() === 0 && await B.locator('[data-balance-essayer]').count() === 0 && await B.locator('[data-balance-ligne-essai]').count() === 1);
await pesees(page); await page.locator('[data-nouvelle-pesee]').click(); await w(page, 700); const F = page.locator('[role=dialog]').first();
ok('5. formulaire de pesée : aucun bandeau, poids brut et tare à la main comme avant', await F.locator('[data-balance-bandeau]').count() === 0 && await F.locator('[data-brut]').count() === 1 && await F.locator('[data-tare]').count() === 1);
ok('5. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
