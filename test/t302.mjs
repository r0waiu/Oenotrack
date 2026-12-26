// 0.203.0-alpha.1 (lot e) : ce qui bloque la saisie, la preuve, la visite et les réglages. 1. encuvage avec une seule cuve (choisie d'office),
// écoulage, deux cuves (« Choisir… », la première option choisie compte) ; 2. toutes les opérations : ce qu'une liste affiche = ce que le
// formulaire contient ; 3. réglages qui piègent (comportement expliqué, champ indispensable jamais masqué, rappels coupés) ; 4. DRM rouverte avec
// motif, version déposée gardée, titre de mouvement confronté à la saisie corrigée ; 5. recherche des guides en mots simples ; 6. visite au
// téléphone : la bulle ne cache pas ce qu'elle montre. Données fictives.
import { open, declaration } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' '); const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// listes visibles : valeur du formulaire (propriété React du select), texte affiché, texte de l'option de cette valeur
const listes = (page) => page.evaluate(() => [...document.querySelectorAll('.liste-champ')].filter((x) => x.getClientRects().length).map((x) => {
  const s = x.querySelector('select'); const k = Object.keys(s).find((a) => a.startsWith('__reactProps')); const p = k ? s[k] : {}; const reliee = p.value !== undefined; const v = String(p.value == null ? '' : p.value);
  const o = [...s.options].find((a) => a.value === v && !a.hasAttribute('data-liste-indication')); const vu = ((x.querySelector('.liste-valeur') || {}).innerText || '').replace(/\s+/g, ' ').trim();
  return { nom: s.getAttribute('aria-label') || '', reliee, v, vu, attendu: o ? o.textContent.replace(/\s+/g, ' ').trim() : 'Choisir…', vide: x.hasAttribute('data-liste-vide') }; }));
const fausses = (L) => L.filter((l) => l.reliee && l.vu !== l.attendu && l.vu !== '');

/* ---------- 1. une seule cuve ---------- */
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: '2026-09-24T09:00:00' }); page.setDefaultTimeout(9000); const P = (ms) => page.waitForTimeout(ms);
  // domaine fictif : des rouges, une pesée, une seule cuve
  const poser = (nCuves) => page.evaluate((n) => { const d = normalizeDb(emptyDb()); d.meta.exemple = false; syncConfig(d); const ok1 = (r) => { if (!r.ok) throw new Error(r.msg); return r; }; const site = d.sites[0].id;
    if (!d.campagnes.length) ok1(campCreate(d, { nom: '2026-2027', debut: '2026-08-01', fin: '2027-07-31' }));
    ok1(profilEnregistrer(d, { region: 'bourgogne', types: ['rouge'] }, '')); for (let i = 1; i <= n; i += 1) ok1(contSave(d, { nom: `Cuve R${i}`, siteId: site, type: d.lists.typesContenant.find((x) => x.forme === 'cuve').id, volMax: 6000 }));
    ok1(opSave(d, { type: 'apport', date: '2026-09-22', cepageId: d.lists.cepages.find((c) => /pinot noir/i.test(c.label)).id, kg: 5000, qualifId: 'conv' })); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, nCuves);
  const encuvage = async () => { await page.click('#tab-pressoir'); await P(700); await page.locator('main [role=tab]', { hasText: /Encuvage/ }).first().click(); await P(400); await page.locator('[data-encuvage-nouveau]').first().click(); await P(700); return ov(page); };
  await poser(1); await page.reload(); await P(1500); let F = await encuvage(); let champ = F.locator('[data-champ="contenantId"]');
  ok('1. une seule cuve : elle est choisie dans le formulaire, et c’est écrit', /Cuve R1/.test(await txt(champ)) && (await champ.locator('[data-choix-seul]').count()) === 1 && /choisie d’office/.test(await txt(champ)), await txt(champ));
  await F.locator('[data-encuvage-apports] input[type=checkbox]').first().check(); await P(300); await F.locator('[data-encuvage-ok]').click(); await P(900); let d = await db(page); const enc = d.ops.find((o) => o.sousType === 'encuvage');
  ok('1. … l’encuvage s’enregistre sans toucher la liste', !!enc && enc.fractions[0].contenantId === d.contenants[0].id, d.ops.length);
  // écoulage : une vendange en cuve, une autre cuve vide
  await page.evaluate(() => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); contSave(x, { nom: 'Cuve R2', siteId: x.sites[0].id, type: x.contenants[0].type, volMax: 6000 }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); }); await page.reload(); await P(1500);
  await page.click('#tab-pressoir'); await P(600); await page.locator('main [role=tab]', { hasText: /Encuvage/ }).first().click(); await P(400); await page.locator('[data-ecouler]').first().click(); await P(700); F = ov(page); champ = F.locator('[data-champ="destId"]');
  ok('1. écoulage : la seule cuve vide est proposée, jamais la cuve de vendange', /Cuve R2/.test(await txt(champ)) && !/Cuve R1/.test(await txt(champ.locator('.liste-valeur').first())), await txt(champ));
  await F.locator('[aria-label="Volume mesuré (hL)"]').fill('30'); await P(200); await F.locator('[data-rouge-ok]').click(); await P(900); d = await db(page); ok('1. … l’écoulage s’enregistre', d.ops.some((o) => o.sousType === 'ecoulage' && o.destId === d.contenants[1].id));
  // deux cuves vides : rien n'est choisi à la place de la personne
  await poser(2); await page.reload(); await P(1500); F = await encuvage(); champ = F.locator('[data-champ="contenantId"]');
  ok('1. deux cuves : la liste affiche « Choisir… », pas la première cuve', (await txt(champ.locator('.liste-valeur').first())) === 'Choisir…' && (await champ.locator('[data-liste-vide]').count()) === 1, await txt(champ));
  await champ.locator('.liste-valeur').first().click(); await P(300); await page.locator('[role=option]:visible', { hasText: 'Cuve R1' }).first().click(); await P(300); await F.locator('[data-encuvage-apports] input[type=checkbox]').first().check(); await P(200); await F.locator('[data-encuvage-ok]').click(); await P(900); d = await db(page);
  ok('1. … choisir la première option suffit, l’encuvage s’enregistre', d.ops.some((o) => o.sousType === 'encuvage' && o.fractions[0].contenantId === d.contenants[0].id)); ok('1. aucune erreur de page', !errors.length, errors); await browser.close();
}
/* ---------- 2 à 4. jeu d'exemple, ordinateur ---------- */
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1050 }, jeu: 'complet' }); page.setDefaultTimeout(9000); const P = (ms) => page.waitForTimeout(ms);
  const fermer = async () => { for (let k = 0; k < 5 && (await page.locator('.overlay').count()); k += 1) { await page.keyboard.press('Escape'); await P(200); const c = page.locator('[data-cfm-ok]'); if (await c.count()) { await c.first().click(); await P(250); } } };
  await page.click('#tab-ops'); await P(600); if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').first().click(); await P(300); }
  const types = [...new Set(await page.locator('[data-op-choix]').evaluateAll((L) => L.map((x) => x.getAttribute('data-op-choix'))))]; const mal = []; let n = 0; let vides = 0;
  for (const t of types) { if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').first().click(); await P(200); }
    await page.locator(`[data-op-choix="${t}"]`).first().click(); await P(420); const tous = page.getByRole('button', { name: /^Afficher tous les champs/ }); if (await tous.count()) { await tous.first().click(); await P(120); }
    await page.evaluate(() => document.querySelectorAll('.overlay details:not([open]) > summary').forEach((s) => s.click())); await P(150); const L = await listes(page); n += L.length; vides += L.filter((l) => l.vide).length; fausses(L).forEach((l) => mal.push([t, l])); await fermer(); if ((await page.locator('#titre-module').count()) && !(await page.locator('main [data-nouvelle-op]').count())) { await page.click('#tab-ops'); await P(400); } }
  ok(`2. ${types.length} opérations ouvertes, ${n} listes : chacune affiche ce que contient le formulaire (${vides} encore à choisir)`, types.length > 40 && n > 80 && !mal.length, mal.slice(0, 6));

  // 3. réglages qui piègent
  await page.locator('main [role=tab]', { hasText: /Catalogue/ }).first().click(); await P(600); await page.getByRole('button', { name: '＋ Nouvelle opération' }).click(); await P(500); let F = ov(page);
  await F.getByLabel('Nom de l’opération').fill('Sulfitage maison'); await P(150); ok('3. création d’une opération : le comportement dit ce qu’il compte ; « Traitement avec intrants » ne déclenche pas d’alerte', (await F.locator('[data-op-compte="intrant"]').count()) === 1 && !(await F.locator('[data-op-nom-produit]').count()));
  await F.locator('input[name="op-base"]').first().check(); await P(250); ok('3. … « Sulfitage maison » sur un simple suivi : signalé, avec le bon comportement en un geste', /ni SO₂/.test(await txt(F.locator('[data-op-compte="suivi"]'))) && /ne sont comptés que si/.test(await txt(F.locator('[data-op-nom-produit="suivi"]'))));
  await F.locator('[data-op-nom-produit-intrant]').click(); await P(250); ok('3. … le geste choisit « Traitement sur une cuve avec intrants »', (await F.locator('[data-op-compte="intrant"]').count()) === 1 && !(await F.locator('[data-op-nom-produit]').count())); await fermer();
  await page.locator('[data-op="sulfitage"]').getByRole('button', { name: /Formulaire/ }).click(); await P(600); F = ov(page); const seg = F.getByRole('radiogroup', { name: 'Affichage : Intrants' });
  ok('3. sulfitage : le champ « Intrants » ne peut plus être masqué', (await seg.getByRole('radio', { name: /Masqué/ }).isDisabled()) && !(await seg.getByRole('radio', { name: /Replié/ }).isDisabled()) && /jamais masqué/.test(await txt(F))); await fermer();
  await page.locator('[data-op="transfert"]').getByRole('button', { name: /Formulaire/ }).click(); await P(600); F = ov(page); await F.getByRole('radiogroup', { name: 'Affichage : Pertes' }).getByRole('radio', { name: /Masqué/ }).click(); await P(250);
  ok('3. transfert : masquer les pertes reste permis, mais l’effet est écrit', /Pertes masquées/.test(await txt(F.locator('[data-fe-masques-avert]')))); await page.keyboard.press('Escape'); await P(200); await fermer();
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.suiviSeuils = { ...(d.settings.suiviSeuils || {}), rappels: Object.fromEntries(JOURNEE_RAPPELS.map((k) => [k, false])) };
    // sulfitage dont un réglage d'avant masquait les intrants ; DRM d'octobre déposée ; sortie du titre déposé corrigée après coup
    formulaireBrutTest(d); function formulaireBrutTest(x) { x.formulaires = [...(x.formulaires || []).filter((f) => f.id !== 'sulfitage'), { id: 'sulfitage', champs: { lignes: { vis: 'masque' } }, perso: [] }]; }
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }); await page.reload(); await P(1800);
  await page.locator('[data-ma-journee-ouvrir]').first().click(); await P(700); F = ov(page); const t3 = await txt(F);
  ok('3. tous les rappels coupés : « Ma journée » le dit en tête avec le nombre de lignes cachées, jamais « Rien à faire aujourd’hui »', /Tous les rappels sont coupés/.test(t3) && /Lignes qui attendent sans être montrées : [1-9]/.test(t3) && !/Rien à faire aujourd’hui/.test(t3), t3.slice(0, 400)); await page.screenshot({ path: `${SC}/shots/t302-journee.png` }); await fermer();
  await page.click('#tab-ops'); await P(500); if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').first().click(); await P(300); } await page.locator('[data-op-choix="sulfitage"]').first().click(); await P(600);
  ok('3. sulfitage réglé avant avec les intrants masqués : le champ est affiché quand même', await ov(page).locator('[data-champ="lignes"]').first().isVisible()); await fermer();

  // 4. DRM rouverte, titre déposé
  const cle = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const k = 'M:2026-10'; const r = drmDeposer(d, k, ''); if (!r.ok) return r.msg; const t = d.titresMouvement.find((x) => x.statut === 'depose'); const op = d.ops.find((o) => (t.opIds || []).includes(o.id)); window.__t = 1;
    const av = op.volL; const r2 = opSave(d, { ...op, volL: Math.round(av * 0.8) }, op.id, { forcer: true }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: r2.ok, msg: r2.msg, titre: t.id, op: op.id, date: op.date, av }; });
  ok('4. mise en place : DRM d’octobre déposée, sortie du titre déposé corrigée', cle && cle.ok, cle); await page.reload(); await P(1800);
  await declaration(page, 'titres'); await P(700); const lg = page.locator(`[data-titre-ligne="${cle.titre}"]`); ok('4. liste des titres : « ≠ saisie corrigée » sur le titre déposé', /≠ saisie corrigée/.test(await txt(lg)), await txt(lg)); await lg.click(); await P(700);
  const e4 = await txt(ov(page).locator('[data-titre-ecarts]')); ok('4. fiche du titre : les deux quantités, et rien n’est changé tout seul', /ne correspond plus à la saisie/.test(e4) && /aujourd’hui/.test(e4) && /Rien n’est changé tout seul/.test(e4) && (await db(page)).titresMouvement.find((x) => x.id === cle.titre).statut === 'depose', e4); await page.screenshot({ path: `${SC}/shots/t302-titre.png` }); await fermer();
  await page.click('#tab-ops'); await P(500); await page.keyboard.press('Escape'); await page.locator('main [role=tab]', { hasText: 'Journal' }).first().click(); await P(700); ok('4. journal des opérations : la saisie porte « ≠ titre déposé »', (await page.locator('[data-op-titre-ecart]').count()) >= 1);
  await declaration(page, 'drm'); await P(700); await page.locator('select[aria-label="Période de la DRM"]').selectOption('M:2026-10').catch(async () => { await page.locator('select[aria-label="Période de la DRM"]').selectOption({ label: /octobre/i }); }); await P(700);
  await page.locator('[data-drm-rouvrir]').click(); await P(400); F = ov(page); await F.locator('button.btn-primary').last().click(); await P(400); ok('4. rouvrir une DRM déposée demande un motif : refusé vide', ((await db(page)).drmDeclarations || []).some((x) => x.periode === 'M:2026-10') && /Indiquez le motif de la réouverture/.test(await txt(F)), await txt(F));
  await F.locator('[data-drm-motif]').fill('Flacons oubliés (essai)'); await F.locator('button.btn-primary').last().click(); await P(800); let d = await db(page);
  ok('4. … avec un motif : rouverte, version déposée gardée avec ses chiffres', (d.drmHistorique || []).length === 1 && d.drmHistorique[0].motif === 'Flacons oubliés (essai)' && Object.keys(d.drmHistorique[0].produits || {}).length > 0 && (await page.locator('[data-drm-versions]').count()) === 1, d.drmHistorique);
  await page.locator('[data-drm-version-voir]').first().click(); await P(300); ok('4. … ses chiffres se relisent', (await page.locator('[data-drm-version-chiffres]').count()) === 1); await fermer(); ok('2 à 4. aucune erreur de page', !errors.length, errors);

  // 5. guides
  await page.locator('[data-aide-bouton]').click(); await P(500); const G = async (q) => { await page.locator('[data-guides-recherche]').fill(q); await P(300); return page.locator('[data-guides-resultats] [data-guide-ouvrir-guide]').evaluateAll((L) => L.map((x) => x.getAttribute('data-guide-ouvrir-guide'))); };
  const Q = [['j’ai cassé des bouteilles', 'bouteilles-cave'], ['mot de passe oublié', 'mot-de-passe-oublie'], ['ajouter un salarié', 'equipe-personne'], ['ajouter du soufre', 'operation'], ['restaurer', 'restaurer'], ['nouveau téléphone', 'autre-appareil'], ['je me suis trompé', 'corriger-operation'], ['faire le plein des barriques', 'ouiller'], ['degorgment', 'cave-degorgement']]; const R5 = []; for (const [q, id] of Q) { const r = await G(q); if (!r.slice(0, 3).includes(id)) R5.push([q, r.slice(0, 4)]); }
  ok('5. guides trouvés avec des mots de tous les jours, une faute ou un pluriel', !R5.length, R5); ok('5. un mot inconnu : aucun guide, message affiché', !(await G('zzzzinconnu')).length && (await page.locator('[data-guides-aucun]').count()) === 1);
  await G('restaurer'); await page.locator('[data-guide-ouvrir-guide="restaurer"]').click(); await P(400); ok('5. guide « Restaurer une sauvegarde » : cinq étapes', /Restaurer une sauvegarde/.test(await txt(page.locator('[data-guide="restaurer"]'))) && /Ce qui est remplacé/.test(await txt(page.locator('[data-guide="restaurer"]')))); await browser.close();
}
/* ---------- 6. visite au téléphone, anglais ---------- */
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, jeu: 'complet' }); page.setDefaultTimeout(9000); const P = (ms) => page.waitForTimeout(ms);
  const chapitre = async (id) => { if (!(await page.locator('[data-visite-sommaire]').count())) { if (!(await page.locator('[data-visite-bouton]').isVisible())) { await page.locator('[data-hdr-plus]').click(); await P(250); } await page.locator('[data-visite-bouton]').click(); await page.waitForSelector('[data-visite-sommaire]'); await P(200); }
    await page.locator(`[data-visite-chapitre="${id}"]`).click(); const vues = []; let avant = 0;
    for (let k = 0; k < 45; k += 1) { await page.waitForFunction(([n]) => document.querySelector('[data-visite-sommaire]') || (document.querySelector('[data-visite-cote]') && document.querySelector('[data-visite]') && document.querySelector('[data-visite]').getAttribute('data-visite') !== String(n)), [avant], { timeout: 9000 }).catch(() => {}); await P(300); if (await page.locator('[data-visite-sommaire]').count()) break;
      const e = await page.evaluate(() => { const v = document.querySelector('[data-visite]'); const b = document.querySelector('[data-visite-cote]'); const h = document.querySelector('.visite-cible'); if (!v || !b) return null; const r = b.getBoundingClientRect(); const c = h && h.getBoundingClientRect(); const I = c ? Math.max(0, Math.min(r.right, c.right) - Math.max(r.left, c.left)) * Math.max(0, Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top)) : 0;
        return { rang: Number(v.getAttribute('data-visite')), titre: (b.querySelector('.font-semibold') || {}).textContent, texte: (b.querySelector('p') || {}).textContent, dedans: r.top >= -1 && r.bottom <= innerHeight + 1, haut: c ? c.height : 0, cache: c && c.width * c.height ? Math.round((100 * I) / (c.width * c.height)) : 0 }; });
      if (!e || vues.some((x) => x.rang === e.rang)) break; avant = e.rang; vues.push(e); await page.locator('[data-visite-suivant]').click(); } return vues; };
  for (const id of ['prise', 'cuverie', 'hygiene']) { const V = await chapitre(id); const pb = V.filter((x) => !x.dedans || (x.haut < 600 ? x.cache > 5 : x.cache > 40)); ok(`6. visite au téléphone, chapitre « ${id} » : ${V.length} étapes, la bulle ne cache pas ce qu’elle montre`, V.length > 5 && !pb.length, pb);
    if (id === 'prise') { const o = V.find((x) => x.titre === 'Les onglets'); ok('6. « Les onglets » parle de la barre du bas, pas du menu de gauche', !!o && /barre du bas/.test(o.texte) && !/menu de gauche/.test(o.texte), o); } }
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await P(1800); await page.evaluate(() => { const b = document.querySelector('[data-aide-bouton]'); if (b) b.click(); }); await P(600); if (!(await page.locator('[data-guides-recherche]').count())) { await page.locator('[data-barre-basse-item="menu"]').click(); await P(400); await page.locator('[data-menu-aide]').click(); await P(500); }
  await page.locator('[data-guides-recherche]').fill('forgot password'); await P(700); const r6 = await page.locator('[data-guide-ouvrir-guide]').first(); ok('6. en anglais : « forgot password » donne le guide traduit', (await r6.getAttribute('data-guide-ouvrir-guide')) === 'mot-de-passe-oublie' && /Forgotten password/.test(await txt(r6)), await txt(r6)); ok('6. pas de défilement de côté, aucune erreur de page', (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) && !errors.length, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t302)'); process.exitCode = ko ? 1 : 0;
