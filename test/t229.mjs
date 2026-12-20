// 0.152.0-alpha.1 : retour arrière (geste « retour » d'Android, balayage de l'iPhone, bouton Précédent) — ferme la fiche ouverte, puis le
// menu, puis revient à l'écran d'avant ; fenêtre fermée autrement (Échap, bouton) : l'historique recule d'office ; au premier écran,
// « Refaites retour pour quitter Œnotrack. » puis un second retour dans les deux secondes quitte la page ; téléphone en anglais.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const etat = (page) => page.evaluate(() => ({ n: (history.state || {}).n, oe: (history.state || {}).oe, len: history.length, ov: document.querySelectorAll('.overlay').length, url: location.href,
  tab: (document.querySelector('[aria-current="page"][id^="tab-"]') || document.querySelector('[aria-selected="true"][id^="tab-"]') || {}).id || '' }));
const retour = async (page, ms = 500) => { await page.evaluate(() => history.back()); await page.waitForTimeout(ms); };
const toastTxt = (page) => page.evaluate(() => { const t = document.querySelector('.toast'); return t ? t.innerText : ''; });
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 } });
  let e = await etat(page);
  ok('1. départ : page de départ marquée au rang 0, aucune garde avant un geste', e.oe === 1 && e.n === 0, e);
  const t0 = e.tab;
  await page.click('#tab-intrants'); await page.waitForTimeout(500); e = await etat(page);
  ok('1. changement d’onglet : garde (rang 1) puis étape d’écran (rang 2)', e.n === 2 && e.tab === 'tab-intrants', e);
  await page.click('#tab-hygiene'); await page.waitForTimeout(500); e = await etat(page);
  ok('1. second changement : rang 3', e.n === 3 && e.tab === 'tab-hygiene', e);
  // 2. fiche ouverte puis « retour » : fermée, l'écran reste
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  await page.locator('[data-plan-menu], [data-carte-menu]').first().click(); await page.waitForTimeout(400);
  ok('2. menu d’un contenant ouvert', (await page.locator('.ctxmenu').count()) === 1);
  await retour(page); e = await etat(page);
  ok('2. retour : menu fermé, toujours sur la Cuverie', (await page.locator('.ctxmenu').count()) === 0 && e.tab === 'tab-cuverie', e);
  const nAvant = e.n;
  await page.click('[data-nouvelle-op-global]'); await page.waitForTimeout(500);
  await page.locator('[data-nouvelle-op-panneau] button', { hasText: 'Sulfitage' }).first().click(); await page.waitForTimeout(700); e = await etat(page);
  ok('2. formulaire d’opération ouvert (une fenêtre)', e.ov === 1, e);
  await retour(page); e = await etat(page);
  ok('2. retour : formulaire fermé sans question (choix 2b)', e.ov === 0 && (await page.locator('[role=alertdialog]').count()) === 0, e);
  // 3. fiche fermée par Échap : l'historique recule d'office (le retour suivant ne « mange » rien)
  await page.click('[data-nouvelle-op-global]'); await page.waitForTimeout(500);
  await page.locator('[data-nouvelle-op-panneau] button', { hasText: 'Sulfitage' }).first().click(); await page.waitForTimeout(600);
  const nOuvert = (await etat(page)).n;
  await page.keyboard.press('Escape'); await page.waitForTimeout(700); e = await etat(page);
  ok('3. Échap : fiche fermée, historique revenu d’un rang', e.ov === 0 && e.n === nOuvert - 1, { e, nOuvert });
  // 4. retours successifs : écrans d'avant dans l'ordre de visite
  const vus = [];
  for (let i = 0; i < 8; i++) { const a = await etat(page); if (a.n <= 1) break; await retour(page); vus.push((await etat(page)).tab); }
  ok('4. retours : Cuverie → Hygiène → Intrants → écran de départ', vus.includes('tab-hygiene') && vus.includes('tab-intrants') && vus[vus.length - 1] === t0, { vus, t0 });
  // 5. premier écran : message, puis la garde revient après deux secondes
  await retour(page, 300); e = await etat(page);
  ok('5. premier écran : « Refaites retour pour quitter Œnotrack. », page toujours là', /Refaites retour pour quitter Œnotrack/.test(await toastTxt(page)) && e.n === 0 && /app\.test/.test(e.url), { e, t: await toastTxt(page) });
  await page.waitForTimeout(2300); e = await etat(page);
  ok('5. après deux secondes : garde reposée (rang 1), l’application reste ouverte', e.n === 1 && /app\.test/.test(e.url), e);
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  // 7. fiche dans une fiche : seule la dernière se ferme
  await page.locator('[data-plan-menu], [data-carte-menu]').first().click(); await page.waitForTimeout(300);
  const fiche = page.locator('.ctxmenu button', { hasText: /Fiche|fiche/ }).first();
  if (await fiche.count()) {
    await fiche.click(); await page.waitForTimeout(600);
    const lien = page.locator('.overlay [data-lot-lien], .overlay .lotlink, .overlay button.link').first();
    if (await lien.count()) { await lien.click(); await page.waitForTimeout(600); }
    const n1 = (await etat(page)).ov;
    await retour(page); const n2 = (await etat(page)).ov;
    ok('7. deux fiches empilées : retour ferme seulement la dernière', n1 >= 1 && n2 === n1 - 1, { n1, n2 });
    while ((await etat(page)).ov) await retour(page);
  } else ok('7. fiche d’un contenant ouverte depuis son menu', false);
  // 8. menu « ⋯ » de l'en-tête
  await page.click('[data-hdr-plus]'); await page.waitForTimeout(300);
  ok('8. menu de l’en-tête ouvert', await page.locator('.hdr-actions.ouvert').count() === 1);
  await retour(page);
  ok('8. retour : menu de l’en-tête refermé', await page.locator('.hdr-actions.ouvert').count() === 0);
  // 8 bis. lien « #licence » suivi : page légale ouverte, adresse sans le lien ; « retour » la ferme sans la rouvrir
  await page.evaluate(() => { window.location.hash = '#licence'; }); await page.waitForTimeout(500);
  ok('8 bis. lien #licence : page ouverte, adresse remise sans le lien', (await etat(page)).ov === 1 && !(await page.evaluate(() => location.hash)));
  await retour(page, 700);
  ok('8 bis. retour : page légale fermée et pas rouverte, adresse sans #licence', (await etat(page)).ov === 0 && !(await page.evaluate(() => location.hash)), await etat(page));
  // 9. second retour au premier écran dans les deux secondes : la page est quittée
  for (let i = 0; i < 8; i++) { const a = await etat(page); if (a.n <= 1) break; await retour(page); }
  const e9 = await etat(page); await retour(page, 300); ok('9. premier retour au premier écran : message', /Refaites retour/.test(await toastTxt(page)), { e9, apres: await etat(page), t: await toastTxt(page) });
  await page.evaluate(() => history.back()); await page.waitForTimeout(1200);
  ok('9. second retour dans les deux secondes : Œnotrack quitté', !/app\.test/.test(page.url()), page.url());
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  // 10. téléphone en anglais : menu de la barre du bas, « Ma journée », message de sortie traduit
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: "localStorage.setItem('oenotrack-langue','en');" });
  await page.click('[data-barre-basse-item="menu"]'); await page.waitForTimeout(500);
  ok('10. téléphone : menu des modules ouvert', (await page.locator('[data-menu-modules]').count()) === 1);
  await retour(page);
  ok('10. retour : menu refermé', (await page.locator('[data-menu-modules]').count()) === 0);
  await page.click('[data-barre-basse-item="afaire"]'); await page.waitForTimeout(500);
  ok('10. « My day » ouvert', (await page.locator('[data-ma-journee]').count()) === 1);
  await retour(page);
  ok('10. retour : refermé', (await page.locator('[data-ma-journee]').count()) === 0);
  for (let i = 0; i < 6; i++) { const a = await etat(page); if (a.n <= 1) break; await retour(page); }
  await retour(page, 300); const t = await toastTxt(page);
  ok('10. message de sortie en anglais', /Press back again to quit Œnotrack/.test(t), t);
  await page.screenshot({ path: SC + '/shots/t229-tel.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t229 : tout passe'); process.exit(ko ? 1 : 0);
