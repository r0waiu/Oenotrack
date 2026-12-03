// 0.68.0-alpha.1 : audit des prompts IA, lot 2 — Paramètres › Assistant IA › « Réflexion du modèle » (réglage de cet appareil, gardé dans
// oenotrack-ia), aperçu qui annonce la relance, réponse coupée relancée une fois (plus longue), élément hors format écarté et signalé,
// journal (relance, écartés), réflexion « Rapide » envoyée au service, anglais. Service d'IA simulé (aucun réseau), données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { histoireLot: true } };
const init = (en) => ({ content: `if (!sessionStorage.getItem('t130')) { localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); localStorage.removeItem('oenotrack-ia-journal'); ${en ? "localStorage.setItem('oenotrack-langue', 'en');" : ''} sessionStorage.setItem('t130', '1'); }` });
const envois = []; let reps = [];
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  envois.push(JSON.parse(route.request().postData() || '{}')); const r = reps.shift() || { t: '{"paragraphes":["Histoire fictive."]}' };
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: r.t }], stop_reason: r.stop || 'end_turn' }) }); return true;
};
const ouvrirLot = async (page) => {
  await page.click('#tab-vinification'); await page.waitForTimeout(300); await page.click('#tab-cuverie'); await page.waitForTimeout(300);
  await page.getByRole('tab', { name: /^(Lots|Batches|Lots)$/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('main tbody tr').first().click(); await page.waitForTimeout(600);
};
{
  const { browser, page, errors } = await open({ init: init(false), routes, viewport: { width: 1360, height: 900 } });
  const cfg = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-ia') || '{}'));
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="ia"]').click(); await page.waitForTimeout(500);
  const R = page.locator('[data-ia-reflexion]');
  ok('réglage « Réflexion du modèle » : trois choix, « Automatique » par défaut, réglage de cet appareil', (await R.count()) === 1 && (await R.locator('[data-ia-reflexion-choix]').count()) === 3 && (await R.locator('[data-ia-reflexion-choix="auto"]').getAttribute('aria-checked')) === 'true' && /Réglage de cet appareil/.test(await txt(R)));
  await R.locator('[data-ia-reflexion-choix="rapide"]').click(); await page.waitForTimeout(300);
  let c = await cfg(); ok('… « Rapide » gardé sur l’appareil (oenotrack-ia › reflexion), clé conservée, rien dans la base', c.reflexion === 'rapide' && !!(c.cles || {}).anthropic && !(await page.evaluate(() => localStorage.getItem('oenotrack-db-v2'))).includes('"reflexion"'));
  await page.screenshot({ path: `${SC}/shots/t130-reflexion.png` });
  // histoire d'un lot : aperçu, réponse coupée puis complète avec un titre hors format
  reps = [{ t: '{"titre":"Histoire","paragraphes":["Début cou', stop: 'max_tokens' }, { t: JSON.stringify({ titre: 'Histoire', paragraphes: ['Histoire fictive du lot, complète.', { gras: 'xxxx-hors-format' }] }) }];
  await ouvrirLot(page); await page.locator('[data-ia-histoire-btn]').click(); await page.waitForTimeout(500);
  ok('aperçu : la relance est annoncée avant l’envoi', (await page.locator('[data-ia-apercu-relance]').count()) === 1 && /seconde fois, une seule/.test(await txt(page.locator('[data-ia-apercu-relance]'))) && envois.length === 0);
  await page.locator('.overlay').last().getByRole('button', { name: /Envoyer cette fois/ }).click(); await page.waitForTimeout(1500);
  ok('réponse coupée : une seconde demande, plus longue ; réflexion « Rapide » envoyée (basse)', envois.length === 2 && envois[1].max_tokens === envois[0].max_tokens * 2 && envois[0].output_config && envois[0].output_config.effort === 'low', envois.map((b) => [b.max_tokens, b.output_config]));
  const corps = await txt(page.locator('body'));
  ok('… histoire affichée, paragraphe hors format écarté et signalé (« le reste est prérempli »)', /Histoire fictive du lot, complète/.test(corps) && /1 élément\(s\) de la réponse de l’IA hors format/.test(corps) && !corps.includes('xxxx-hors-format'));
  await page.screenshot({ path: `${SC}/shots/t130-histoire.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const J = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-ia-journal') || '[]'));
  ok('journal : relance et élément écarté notés, jamais le contenu', J.length === 1 && J[0].relance === 'coupee' && J[0].ecartes === 1 && J[0].ok && !JSON.stringify(J).includes('Histoire fictive'), J);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="ia"]').click(); await page.waitForTimeout(500);
  const tj = await txt(page.locator('[data-ia-journal]'));
  ok('… journal affiché : « relancé : réponse coupée », « 1 écarté(s) »', (await page.locator('[data-ia-journal-relance]').count()) === 1 && /relancé : réponse coupée/i.test(tj) && /1 écarté\(s\)/.test(tj), tj.slice(0, 400));
  // coupée deux fois : message clair, rien d'affiché
  reps = [{ t: '{"paragraphes":["a', stop: 'max_tokens' }, { t: '{"paragraphes":["ab', stop: 'max_tokens' }]; envois.length = 0;
  await ouvrirLot(page); await page.locator('[data-ia-histoire-btn]').click(); await page.waitForTimeout(500);
  await page.locator('.overlay').last().getByRole('button', { name: /Envoyer cette fois/ }).click(); await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SC}/shots/t130-coupee.png` });
  ok('coupée deux fois : une seule relance, message clair (réessayer avec moins, ou « Rapide »)', envois.length === 2 && /coupée avant la fin, même après une seconde demande/.test(await txt(page.locator('body'))));
  ok('aucune erreur de console', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ init: init(true), routes, viewport: { width: 390, height: 844 } });
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="ia"]').click(); await page.waitForTimeout(600);
  const R = page.locator('[data-ia-reflexion]'); const t = await txt(R);
  ok('anglais au téléphone : réglage traduit, sans débordement', !/Réflexion du modèle|Automatique|Réglage de cet appareil/.test(t) && /\w/.test(t) && (await page.evaluate(() => document.documentElement.scrollWidth)) <= 392, t);
  await page.screenshot({ path: `${SC}/shots/t130-en.png` });
  ok('aucune erreur de console (anglais)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt130 : tout passe'); process.exit(ko ? 1 : 0);
