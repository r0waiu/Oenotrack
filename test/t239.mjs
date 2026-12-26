// 0.159.0-alpha.1 : produits de maintenance au niveau des produits d'hygiène — FT et FDS déposées qui remplissent la fiche, classe alimentaire,
// fiche de consultation (sécurité, lots), fiches de sécurité ; intervention : produit interdit rangé à part, « Non conforme », écart au journal et dans
// l'audit ; matériel en contact avec le vin ; anglais au téléphone. Base de test 0.159.0-alpha.1 (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.159.0-alpha.1-produits-maintenance.json', import.meta.url), 'utf8'); const F0 = JSON.parse(fx);
const GR = F0.produitsMaintenance[0].id; const DE = F0.produitsMaintenance.find((p) => p.nom === 'Dégrippant fictif').id; const COMP = F0.lists.equipements.find((e) => /^Compresseur/.test(e.label)).id;
const init = (en) => `if (!localStorage.getItem('t239')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t239', '1'); }`;
const FT = `FICHE TECHNIQUE\nHUILE FICTIVE 239\nFabricant : Lubrifiants Fictifs SAS\nDate de révision : 12/05/2026\nDomaine d’application : compresseur et mécanismes de la cave.\nHomologation NSF H1 n° 000239 : contact alimentaire fortuit.\nTempérature d'utilisation : -10 à 90 °C\nConditionnement : bidon de 5 L\n`;
const FDS = `FICHE DE DONNÉES DE SÉCURITÉ\nConforme au règlement (CE) n° 1907/2006\nDate de révision : 03/02/2026 Version : 2.0\nRUBRIQUE 1 : Identification de la substance/du mélange et de la société/l'entreprise\n1.1 Identificateur de produit\nNom du produit : HUILE FICTIVE 239\n1.2 Utilisations identifiées : lubrifiant\n1.3 Fournisseur : Lubrifiants Fictifs SAS\n1.4 Numéro d'appel d'urgence : 01 00 00 00 00\nRUBRIQUE 2 : Identification des dangers\nMention d'avertissement : Attention\nPictogrammes : SGH07\nH317 : Peut provoquer une allergie cutanée.\nRUBRIQUE 4 : Premiers secours\nContact avec la peau : laver à l'eau et au savon.\nRUBRIQUE 7 : Manipulation et stockage\n7.2 Conditions de stockage : à l'abri du gel.\nRUBRIQUE 8 : Contrôles de l'exposition/protection individuelle\nProtection des mains : porter des gants.\nRUBRIQUE 10 : Stabilité et réactivité\n10.5 Matières incompatibles : oxydants forts.\n`;
const fichiers = [{ name: 'FT-huile-fictive-239.txt', mimeType: 'text/plain', buffer: Buffer.from(FT) }, { name: 'FDS-huile-fictive-239.txt', mimeType: 'text/plain', buffer: Buffer.from(FDS) }];
const maint = async (page, re, vue) => { await page.click('#tab-equipements'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(300); await page.locator(`[data-maint-vue="${vue}"]`).click(); await page.waitForTimeout(400); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: init(false) });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const top = () => page.locator('.overlay').last();
  // 1. liste
  await maint(page, /Maintenance/, 'produits'); let t = await txt(page.locator('[data-produits-maintenance]'));
  ok('1. liste : tuiles, nature, « NSF H1 », « Hors chai seulement (BIO) »', (await page.locator('[data-maint-kpis] .kpi-lbl').count()) === 6 /* 0.161.0-alpha.1 : versions en ligne ; 0.163.0-alpha.1 : certificats NSF */ && /Dégrippant, aérosol technique/.test(t) && /NSF H1/.test(await txt(page.locator('[data-maint-classe="h1"]'))) && /Hors chai seulement \(BIO\)/.test(t), t.slice(0, 900));
  await page.screenshot({ path: SC + '/shots/t239-liste.png' });
  // 2. fiche de consultation
  await page.locator(`[data-maint-stock="${DE}"]`).click(); await page.waitForTimeout(500); t = await txt(top());
  ok('2. fiche : sécurité (danger, H222, protections), lot DG-0001 et sa péremption, intervention, « non apte au contact alimentaire »', /H222/.test(t) && /Lunettes/i.test(t) && /DG-0001/.test(t) && /à utiliser avant le 10\/12\/2026/.test(t) && /Pressoir 4 000 kg/.test(t) && /non apte au contact alimentaire/.test(t), t.slice(0, 1500));
  await page.screenshot({ path: SC + '/shots/t239-fiche.png' });
  await top().getByRole('button', { name: /Fiche de sécurité/ }).click(); await page.waitForTimeout(500); t = await txt(top().locator('.report'));
  ok('2. fiche de sécurité à afficher : « NON APTE », protections, premiers secours', /NON APTE : jamais sur une partie en contact avec le moût ou le vin/.test(t) && /Protections obligatoires/i.test(t) && /rincer à l’eau/.test(t), t.slice(0, 700));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 3. création d'après la FT et la FDS
  await page.locator('[data-produits-maintenance] input[type=file]').first().setInputFiles(fichiers); await page.waitForTimeout(1500);
  const f = top(); const val = (l) => f.locator(l).first().inputValue();
  // 0.203 : la classe alimentaire vaut un « oui » de conformité — jamais remplie d'avance, reprise d'un geste
  ok('3. classe alimentaire lue : montrée, à confirmer, jamais remplie d’avance', (await val('select[aria-label="Classe alimentaire"]')) === '' && (await f.locator('[data-fds-confirmer-ok="classeAlim"]').count()) === 1);
  await f.locator('[data-fds-confirmer-ok="classeAlim"]').click(); await page.waitForTimeout(250);
  const lus = { nom: await val('[aria-label="Nom du produit de maintenance"]'), nature: await val('select[aria-label="Nature du produit de maintenance"]'), classe: await val('select[aria-label="Classe alimentaire"]'), epi: await txt(f.locator('[aria-label="Protections individuelles"] [aria-pressed="true"]')), temp: await val('input[placeholder="ex. −20 à 120 °C"]'), usage: await val('[aria-label="Usage"]'), picto: await txt(f.locator('[aria-label="Pictogrammes de danger"] [aria-pressed="true"]')) };
  ok('3. FT et FDS lues : nom, nature « Huile hydraulique, de compresseur », classe NSF H1, gants, SGH07, température et usage', /Huile fictive 239/i.test(lus.nom) && lus.nature === 'hydraulique' && lus.classe === 'h1' && /Gants/i.test(lus.epi) && lus.picto.length > 2 && /-10 à 90 °C/.test(lus.temp) && /compresseur/.test(lus.usage), lus);
  ok('3. contact alimentaire « Oui » d’après la classe ; « Non » choisi retire la classe, H2 le remet à « Non »', await (async () => {
    const g = f.locator('[role=group][aria-label="Apte au contact alimentaire"], [data-oui-non="Apte au contact alimentaire"]').first(); await g.getByRole('button', { name: 'Non', exact: true }).click(); await page.waitForTimeout(150); const a = await val('select[aria-label="Classe alimentaire"]');
    await f.locator('select[aria-label="Classe alimentaire"]').selectOption('h1'); await page.waitForTimeout(150); return a === '' && (await g.getByRole('button', { name: 'Oui', exact: true }).getAttribute('aria-pressed')) === 'true'; })());
  await page.screenshot({ path: SC + '/shots/t239-form.png' });
  await f.locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(900);
  let d = await db(); const h = d.produitsMaintenance.find((p) => /Huile fictive 239/i.test(p.nom));
  ok('3. produit créé, deux fichiers joints (FT, FDS), dates des fiches ; sa fiche s’ouvre', h && h.classeAlim === 'h1' && h.contactAlimentaire === 'oui' && h.fdsDate === '2026-02-03' && h.ftDate === '2026-05-12' && d.docs.filter((x) => x.cible && x.cible.type === 'produitMaintenance' && x.cible.id === h.id).map((x) => x.cat).sort().join() === 'fds,ft' && (await page.locator(`[data-maint-fiche="${h.id}"]`).count()) === 1, h);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 4. réception avec péremption
  await page.locator(`[data-maint-mouv="${GR}"]`).click(); await page.waitForTimeout(400); await top().locator('input[aria-label="Quantité du mouvement"]').fill('3'); await top().locator('input[aria-label="À utiliser avant le"]').fill('2029-01-31'); await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(600);
  d = await db(); ok('4. entrée de stock avec sa péremption', d.mouvementsMaintenance.some((m) => m.produitId === GR && m.type === 'entree' && m.peremption === '2029-01-31'));
  // 5. intervention
  await page.locator('[data-maint-vue="plan"]').click(); await page.waitForTimeout(400);
  ok('5. journal des interventions : « non conforme » sur celle du pressoir', (await page.locator('[data-maint-ecart]').count()) === 1);
  await page.locator('button', { hasText: 'Enregistrer une intervention' }).first().click(); await page.waitForTimeout(500); const m = top();
  await m.locator('select[aria-label="Équipement"]').selectOption('pompe'); await m.locator('[data-maint-produit-ajouter]').click(); await page.waitForTimeout(300);
  const sp = m.locator('[data-maint-produit="0"] select').first(); const opts = (await sp.locator('option').evaluateAll((L) => L.map((o) => [o.value, o.textContent]))).filter((x) => x[0]);
  ok('5. pompe : dégrippant proposé en dernier, « interdit ici (non alimentaire, BIO) »', opts.length === 3 && opts[2][0] === DE && /interdit ici \(non alimentaire, BIO\)/.test(opts[2][1]) && !opts.slice(0, 2).some((x) => /interdit/.test(x[1])), opts);
  await sp.selectOption(DE); await page.waitForTimeout(400); t = await txt(m);
  ok('5. dernier lot proposé avec sa péremption ; « Non conforme » (contact, BIO, lot périmé) affiché', (await m.locator('input[aria-label="Lot du produit de maintenance 1"]').inputValue()) === 'DG-0001' && (await m.locator('input[aria-label="À utiliser avant le, produit de maintenance 1"]').inputValue()) === '2026-12-10' && /Non conforme : Dégrippant fictif n’est pas apte au contact alimentaire/.test(t) && /hors chai seulement en BIO/.test(t), t.slice(0, 1500));
  await page.screenshot({ path: SC + '/shots/t239-intervention.png' });
  await m.locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700); d = await db(); const it = d.maintenance.filter((x) => (x.ecarts || []).length);
  ok('5. enregistrée quand même, avec ses écarts', it.length === 2 && (await page.locator('[data-maint-ecart]').count()) === 2, it);
  // 6. matériel : contact avec le vin
  await page.locator('main [role=tab]', { hasText: /Parc/ }).first().click(); await page.waitForTimeout(400); await page.getByText('Compresseur (fictif)', { exact: false }).first().click(); await page.waitForTimeout(500);
  ok('6. fiche du compresseur : « En contact avec le moût ou le vin » Non', /En contact avec le moût ou le vin Non/i.test(await txt(top())) && (await top().locator('[data-equip-contact="non"]').count()) === 1, (await txt(top())).slice(0, 600));
  ok('aucune erreur dans la page', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await maint(page, /Maintenance/, 'produits'); const t = await txt(page.locator('[data-produits-maintenance]'));
  ok('7. anglais au téléphone : nature, dangers et tuiles traduits', /Penetrating oil, technical spray/.test(t) && /Not suitable for food contact/i.test(t) && /Low stocks/i.test(t) && /Outside the winery only \(BIO\)/.test(t), t.slice(0, 900));
  ok('7. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t239-tel-en.png' });
  await page.locator('[data-maint-produit-nouveau]').click(); await page.waitForTimeout(500); const F = await txt(page.locator('.overlay').last());
  ok('7. formulaire en anglais, sans mot français', /Food-grade class/i.test(F) && !/\b(alimentaire|aucune|moût|produit)\b/i.test(F), (F.match(/.{30}\b(alimentaire|aucune|moût|produit)\b.{30}/i) || [F.slice(0, 300)])[0]);
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t239 : produits de maintenance)'); process.exit(ko ? 1 : 0);
