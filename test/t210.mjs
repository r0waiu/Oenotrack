// 0.133.0-alpha.2 : menu latéral adapté à la hauteur de l'écran dès l'ouverture (signalé par l'exploitation : à l'ouverture, le bas
// du menu restait sous l'écran tant que la page n'avait pas défilé) ; « Réduire le menu » toujours visible ; défilement de la page,
// changement de taille de la fenêtre, rail replié, anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const mesure = (page) => page.evaluate(() => {
  const a = document.querySelector('[data-menu-lateral]'); const r = a.getBoundingClientRect(); const b = document.querySelector('[data-menu-lateral-replier]').getBoundingClientRect();
  return { haut: Math.round(r.top), bas: Math.round(r.bottom), H: innerHeight, defile: a.scrollHeight > a.clientHeight + 1, btnHaut: Math.round(b.top), btnBas: Math.round(b.bottom), etat: a.dataset.menuLateral };
});
const dansEcran = (m) => m.bas <= m.H && m.btnBas <= m.H && m.btnHaut >= Math.max(0, m.haut);
for (const [w, h, etat] of [[1500, 700, 'ouvert'], [1366, 650, 'replie'], [1920, 1000, 'ouvert']]) {
  const { browser, page, errors } = await open({ viewport: { width: w, height: h } });
  const m0 = await mesure(page);
  ok(`${w} × ${h} : à l'ouverture, le menu (${etat}) s'arrête au bas de l'écran et « Réduire le menu » est visible`, m0.etat === etat && m0.haut > 0 && dansEcran(m0), m0);
  await page.mouse.wheel(0, 600); await page.waitForTimeout(400);
  const m1 = await mesure(page);
  // page longue : le menu colle en haut sur toute la hauteur ; page courte : il remonte avec la page au-dessus du pied de page
  ok('… page défilée : le menu colle en haut de la fenêtre, jamais plus bas que l’écran, le bouton reste visible', m1.haut <= 1 && m1.bas <= m1.H && m1.btnBas <= m1.H && m1.btnHaut >= 0 && (m1.haut < 0 || m1.bas >= m1.H - 3), m1);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  await page.setViewportSize({ width: w, height: h - 150 }); await page.waitForTimeout(400);
  const m2 = await mesure(page);
  ok('… fenêtre réduite en hauteur : le menu suit, ses entrées défilent dedans', dansEcran(m2) && m2.defile, m2);
  const dernier = page.locator('[data-menu-lateral] .menu-lat-liste .menu-lat-item').last();
  await dernier.scrollIntoViewIfNeeded(); const rD = await dernier.boundingBox();
  ok('… dernière entrée atteinte en faisant défiler le menu', rD && rD.y + rD.height <= m2.H, rD);
  if (w === 1500) await page.screenshot({ path: SC + '/shots/t210-menu.png' });
  ok('… aucune erreur', !errors.length, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ viewport: { width: 1500, height: 700 } });
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
  const m = await mesure(page); const t = await page.locator('[data-menu-lateral-replier]').innerText();
  ok('anglais : même hauteur, bouton traduit', dansEcran(m) && /menu/i.test(t) && !/Réduire/.test(t), { m, t });
  ok('… aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} ÉCHEC(S)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
