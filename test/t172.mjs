// 0.99.0-alpha.2 : FT et FDS déposées depuis la fiche ouverte d'un produit — pictogrammes de danger et protections cochés dans le
// formulaire (avant : décochés, puis effacés à l'enregistrement), rubrique « Sécurité (FDS) » ouverte ; protections d'un second document
// ajoutées à la liste ; même suivi pour un produit d'hygiène ; champs « Allergènes : précisions » et « Utilisation en bio : précisions »
// retirés (texte déjà enregistré lisible et retirable) ; anglais au téléphone.
// Textes de documents entièrement fictifs (test/fixtures/fiches-produits/textes-fictifs.json), jeu d'exemple ; aucun service d'IA.
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
const DIR = path.dirname(new URL(import.meta.url).pathname); const TX = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures', 'fiches-produits', 'textes-fictifs.json'), 'utf8'));
const TMP = path.join(SC, 't172'); fs.mkdirSync(TMP, { recursive: true });
const ecrire = (nom, t) => { const f = path.join(TMP, nom); fs.writeFileSync(f, t); return f; };
// le second document (détartrant) est daté après le premier : version en vigueur, ses propositions sont montrées
const fSoFds = ecrire('FDS sorbate fictif.txt', TX.sorbateFds); const fQuick = ecrire('FDS detartrant fictif.txt', TX.fdsQuick.replace(/2025/g, '2026')); const fChFds = ecrire('FDS chloronet fictif.txt', TX.chloreFds);
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const CLE = 'oenotrack-db-v2';

{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), CLE);
  const top = () => page.locator('.overlay').last();
  const onglet = async (tab, nom) => { await page.click(tab); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: nom }).first().click(); await page.waitForTimeout(400); };
  const deposer = async (fichier, sel) => { await top().locator(sel || 'input[type=file]').first().setInputFiles([fichier]); for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 1; i += 1) await page.waitForTimeout(250); await page.waitForTimeout(300); };
  const joindre = async () => { await top().locator('button', { hasText: /^Joindre 1 document$/ }).click(); await page.waitForTimeout(900); };
  const presses = async (sel) => top().locator(`${sel} button[aria-pressed="true"]`).count();
  // 1. intrant : formulaire ouvert, FDS déposée
  await onglet('#tab-intrants', /Produits & règles/);
  let d = await db(); const p0 = d.produits.find((p) => p.categorie === 'oeno' && !(p.pictos || []).length && !(p.epi || []).length && !p.mention);
  const ouvrir = async () => { await page.locator('main tr', { hasText: p0.nom }).first().locator('button', { hasText: /Modifier/ }).first().click(); await page.waitForTimeout(500); };
  await ouvrir();
  await top().locator('[data-produit-infos] button[aria-expanded]').click(); await page.waitForTimeout(150);
  const infos = await top().locator('[data-produit-infos]').innerText();
  ok('Formulaire d’un intrant : plus de champs « Allergènes : précisions » ni « Utilisation en bio : précisions » ; six informations', !/Allergènes : précisions/i.test(infos) && !/Utilisation en bio/i.test(infos) && /\/ 6/.test(infos) && /Conservation/i.test(infos), infos.slice(0, 300));
  ok('… rubrique « Sécurité (FDS) » repliée, 0 / 9', /0 \/ 9/.test(await top().locator('[data-produit-securite] > button').innerText()) && (await top().locator('[data-produit-pictos]').count()) === 0);
  await deposer(fSoFds);
  const prop = await top().locator('[data-fiche-infos]').innerText().catch(() => '');
  ok('FDS fictive lue : pictogramme, protection obligatoire et protections selon les cas proposés ; aucune « précision »', /SGH07/.test(prop) && /Lunettes/.test(prop) && /Protections selon les cas/.test(prop) && !/précisions/i.test(prop), prop.slice(0, 400));
  await joindre();
  d = await db(); let p = d.produits.find((x) => x.id === p0.id);
  ok('Joint : la fiche reçoit mention, pictogramme et protection', p.mention === 'attention' && p.pictos.join() === 'SGH07' && p.epi.join() === 'lunettes', [p.mention, p.pictos, p.epi]);
  ok('Formulaire resté ouvert : rubrique « Sécurité (FDS) » ouverte, pictogramme « Nocif, irritant » et protection « Lunettes » cochés (avant : décochés)',
    (await top().locator('[data-produit-pictos]').count()) === 1 && (await presses('[data-produit-pictos]')) === 1 && (await top().locator('[data-produit-pictos] button[title^="SGH07"]').getAttribute('aria-pressed')) === 'true'
    && (await presses('[data-produit-epi]')) === 1 && (await top().locator('[data-produit-epi] button[aria-pressed="true"]').innerText()).includes('Lunettes') && /8 \/ 9/.test(await top().locator('[data-produit-securite] > button').innerText()));
  await page.screenshot({ path: `${SC}/shots/t172-securite.png` });
  await top().locator('[data-produit-epi] button', { hasText: /Gants/ }).first().click(); await page.waitForTimeout(150);
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(600);
  d = await db(); p = d.produits.find((x) => x.id === p0.id);
  ok('« Enregistrer » : pictogramme et protections gardés (avant : effacés), protection cochée à la main ajoutée', p.pictos.join() === 'SGH07' && p.epi.slice().sort().join() === 'gants,lunettes' && p.mention === 'attention' && /poussières/.test(p.epiConditions), [p.pictos, p.epi]);
  // 2. second document : ce qu'il ajoute aux listes est coché d'office, ce qui changerait un texte ne l'est pas
  await ouvrir();
  ok('Formulaire rouvert : rubrique « Sécurité (FDS) » ouverte d’office avec ses cases', (await presses('[data-produit-pictos]')) === 1 && (await presses('[data-produit-epi]')) === 2);
  await deposer(fQuick);
  const li = (k) => top().locator(`[data-fiche-infos] li:has([data-info="${k}"])`);
  ok('Second document : pictogrammes et protections « ajoutés à la liste » cochés d’office ; mention d’avertissement différente non cochée',
    (await top().locator('[data-info="epi"]').isChecked()) && /ajouté à la liste/.test(await li('epi').innerText()) && /Écran facial/.test(await li('epi').innerText()) && (await top().locator('[data-info="pictos"]').isChecked()) && /ajouté à la liste/.test(await li('pictos').innerText())
    && (await top().locator('[data-info="mention"]').count()) === 1 && !(await top().locator('[data-info="mention"]').isChecked()), await top().locator('[data-fiche-infos]').innerText().catch(() => ''));
  await joindre();
  d = await db(); p = d.produits.find((x) => x.id === p0.id);
  ok('Joint : listes réunies sur la fiche, rien de retiré, mention gardée', p.pictos.join() === 'SGH05,SGH07' && p.epi.join() === 'gants,lunettes,visiere' && p.mention === 'attention', [p.pictos, p.epi, p.mention]);
  ok('… et cochées dans le formulaire ouvert (deux pictogrammes, trois protections)', (await presses('[data-produit-pictos]')) === 2 && (await presses('[data-produit-epi]')) === 3);
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(600);
  d = await db(); p = d.produits.find((x) => x.id === p0.id);
  ok('« Enregistrer » : listes gardées', p.pictos.join() === 'SGH05,SGH07' && p.epi.join() === 'gants,lunettes,visiere', [p.pictos, p.epi]);
  // 3. produit d'hygiène : même suivi du formulaire ouvert
  await onglet('#tab-hygiene', /Produits d’hygiène/);
  await page.getByRole('button', { name: /＋ Nouveau produit/ }).first().click(); await page.waitForTimeout(400);
  await top().locator('label:has-text("Nom du produit") input').first().fill('Détergent fictif 172');
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700);
  d = await db(); const h0 = d.produitsHygiene.find((x) => /fictif 172/i.test(x.nom));
  ok('Produit d’hygiène créé sans sécurité', !!h0 && !(h0.pictos || []).length && !(h0.epi || []).length, h0);
  if (!(await page.locator('.overlay').count())) { await page.locator('main', { hasText: h0.nom }).getByText(h0.nom, { exact: false }).first().click(); await page.waitForTimeout(500); }
  if (!(await top().locator('input[type=file]').count()) || !/Modifier «/.test(await top().locator('h2').first().innerText().catch(() => ''))) { await top().locator('button', { hasText: /Modifier/ }).first().click(); await page.waitForTimeout(500); }
  ok('Formulaire du produit d’hygiène ouvert', /Modifier «/.test(await top().locator('h2').first().innerText().catch(() => '')), await top().locator('h2').first().innerText().catch(() => ''));
  await deposer(fChFds, 'input[aria-label="Fichiers à joindre"]'); await joindre();
  d = await db(); let h = d.produitsHygiene.find((x) => x.id === h0.id);
  ok('FDS fictive jointe au produit d’hygiène : mention, pictogrammes et protections sur la fiche', h.mention === 'danger' && h.pictos.join() === 'SGH05,SGH09' && h.epi.length === 4, [h.mention, h.pictos, h.epi]);
  ok('… et cochés dans le formulaire resté ouvert (avant : seuls quelques textes suivaient)', (await presses('[role=group][aria-label="Pictogrammes de danger"]')) === 2 && (await presses('[role=group][aria-label="Protections individuelles"]')) === 4 && /ventilation insuffisante/.test(await top().locator('textarea[data-hyg-epi-conditions]').inputValue()));
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700);
  d = await db(); h = d.produitsHygiene.find((x) => x.id === h0.id);
  ok('« Enregistrer » : sécurité du produit d’hygiène gardée', h.mention === 'danger' && h.pictos.join() === 'SGH05,SGH09' && h.epi.length === 4 && /ventilation/.test(h.epiConditions), [h.mention, h.pictos, h.epi]);
  // 4. précisions déjà enregistrées : lisibles et retirables
  await page.evaluate(([k, id]) => { const x = JSON.parse(localStorage.getItem(k)); const q = x.produits.find((y) => y.id === id); q.allergenes = 'lysozyme issu de l’œuf (fictif)'; q.usageBio = 'précision fictive sur le bio'; localStorage.setItem(k, JSON.stringify(x)); }, [CLE, p0.id]);
  await page.reload(); await page.waitForTimeout(1500);
  await onglet('#tab-intrants', /Produits & règles/); await ouvrir();
  const pr = top().locator('[data-produit-precision]');
  ok('Précisions d’avant : montrées dans « Allergènes & revendications » avec « Retirer »', (await pr.count()) === 2 && /lysozyme/.test(await top().locator('[data-produit-precision="allergenes"]').innerText()) && /précision fictive sur le bio/.test(await top().locator('[data-produit-precision="usageBio"]').innerText()));
  await top().locator('[data-produit-precision-retirer="usageBio"]').click(); await page.waitForTimeout(150);
  ok('« Retirer » : la précision sur le bio disparaît, celle des allergènes reste', (await pr.count()) === 1);
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(600);
  d = await db(); p = d.produits.find((x) => x.id === p0.id);
  ok('Enregistré : précision retirée vidée, l’autre gardée ; sécurité intacte', p.usageBio === '' && /lysozyme/.test(p.allergenes) && p.epi.join() === 'gants,lunettes,visiere', [p.usageBio, p.allergenes, p.epi]);
  ok('Aucune erreur de page (bureau)', !errors.length, errors);
  await browser.close();
}
// 5. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  const top = () => page.locator('.overlay').last();
  const d0 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), CLE); const p0 = d0.produits.find((p) => p.categorie === 'oeno');
  await page.evaluate(([k, id]) => { const x = JSON.parse(localStorage.getItem(k)); const q = x.produits.find((y) => y.id === id); q.allergenes = 'lysozyme issu de l’œuf (fictif)'; localStorage.setItem(k, JSON.stringify(x)); }, [CLE, p0.id]);
  await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-intrants'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /Products & rules/ }).first().click(); await page.waitForTimeout(500);
  const carte = page.locator('main .card:visible', { hasText: p0.nom }).first(); await carte.scrollIntoViewIfNeeded();
  const bm = carte.locator('button', { hasText: /Edit/ }).first();
  if (await bm.count()) await bm.click(); else { await carte.locator('[data-ligne-menu]').first().click(); await page.waitForTimeout(200); await page.locator('[role=menuitem]', { hasText: /Edit/ }).first().click(); }
  await page.waitForTimeout(600);
  const txt = await top().innerText();
  ok('Anglais : précision enregistrée traduite, « Remove » ; plus de champs « précisions »', /Saved detail on allergens:/.test(txt) && /lysozyme/.test(txt) && (await top().locator('[data-produit-precision-retirer="allergenes"]').innerText()) === 'Remove' && !/Allergens: details|Allergènes : précisions|Précision enregistrée/.test(txt), txt.slice(0, 300));
  ok('Téléphone : la fiche ne dépasse pas la largeur de l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('Aucune erreur de page (téléphone)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S) (t172)` : '\nTOUT EST BON (t172)'); process.exit(ko ? 1 : 0);
