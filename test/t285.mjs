// 0.200.0-alpha.1 : quai de pesée rapide — pesées à la suite, apporteur trouvé par son n°, parcelles de l'apporteur, tickets en lot,
// registre par pages et filtres, site de la pesée, site habituel, profils du quai. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const MDP = 'Essai-Fictif-2026';
// base fictive : trois sites, soixante apporteurs numérotés, une parcelle chacun, 130 pesées
const preparer = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2'));
  d.sites[0].adresse = '1 rue Fictive, 51000 Ville-Fictive'; const s2 = siteSave(d, { nom: 'Centre Fictif Nord', adresse: '9 route Fictive, 51999 Nord-Fictif' }); const cru = d.crus.filter((c) => !c.masque)[0].id; const cep = d.lists.cepages[0].id; const A = [];
  for (let i = 1; i <= 60; i++) { const n = String(i).padStart(4, '0'); const r = apporteurSave(d, { nom: `Associé Essai ${n}`, commune: 'Ville-Fictive', apporteur: true, associe: { actif: true, numero: `Z-${n}`, adhesion: '2020-01-01', parts: [] } }); A.push(r.a ? r.a.id : r.id || d.apporteurs[d.apporteurs.length - 1].id);
    parcelleSave(d, { nom: `Parcelle Essai ${n}`, cruId: cru, cepageId: cep, apporteurId: A[i - 1], surfaceHa: 1 }); }
  const an = d.campagnes[d.campagnes.length - 1]; let k = 0; const mot = []; for (let i = 0; i < 130; i++) { const r = peseeSave(d, { date: '2026-09-1' + (i % 5), heure: '08:00', apporteurId: A[i % 60], cruId: cru, cepageId: cep, qualifId: 'conv', kg: '1000', etat: 'sain', valider: true }, null, { par: '', maintenant: '2026-09-15T08:00:00Z' }); if (r.ok) k++; else mot.push(r.msg); }
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { k, mot: mot.slice(0, 2), s2: d.sites[d.sites.length - 1].id, sites: d.sites.length, app: d.apporteurs.filter((a) => a.associe).length, parc: d.parcelles.filter((p) => /Essai/.test(p.nom)).length }; });
const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const fermerTout = async (page) => { for (let i = 0; i < 6 && await page.locator('[role=dialog]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
{ // ---------- 1. au bureau
const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 } }); page.setDefaultTimeout(12000);
const P = await preparer(page); ok('1. base fictive', P.k === 130 && P.app >= 60 && P.parc === 60, P); await page.reload(); await page.waitForTimeout(1800);
await page.click('#tab-pressoir'); await page.waitForTimeout(700); if (await page.locator('main .subtab', { hasText: 'Pesées' }).count()) await page.locator('main .subtab', { hasText: 'Pesées' }).first().click(); await page.waitForTimeout(500);
ok('1. registre par pages : 50 pesées puis « Afficher plus »', await page.locator('main [data-num-pesee]').count() === 50 && await page.locator('[data-pesees-plus]').count() === 1, await page.locator('main [data-num-pesee]').count());
const n0 = (await lireDb(page)).ops.length; const F = page.locator('[role=dialog]').first();
await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500);
ok('1. deux boutons : « Peser et suivante » et « Peser et valider »', await F.locator('[data-peser-suivante]').count() === 1 && await F.locator('button', { hasText: 'Peser et valider' }).count() === 1);
ok('1. champs peu utilisés rangés, obligatoires visibles', await F.locator('details[data-pesee-plus]').count() === 1 && !(await F.locator('details[data-pesee-plus]').getAttribute('open')) && await F.getByLabel('Heure de cueillette').isVisible() === false && await F.locator('[data-brut]').isVisible() && await F.locator('[data-tap]').isVisible());
ok('1. le curseur est sur l’apporteur', await page.evaluate(() => !!(document.activeElement.closest('[data-champ="apporteurId"]'))));
await page.keyboard.type('Z-0042'); await page.waitForTimeout(400);
{ const O = await page.locator('[role=option]').allInnerTexts(); ok('1. n° d’associé tapé : la bonne personne d’abord, avec son n°', /Associé Essai 0042/.test(O[0] || '') && /Z-0042/.test(O[0] || ''), O.slice(0, 4)); }
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
ok('1. Entrée passe au champ suivant', await page.evaluate(() => !!(document.activeElement.closest('[data-champ="parcelleId"]'))), await page.evaluate(() => document.activeElement.outerHTML.slice(0, 200)));
await page.keyboard.type('Parcelle'); await page.waitForTimeout(400);
{ const O = await page.locator('[role=option]').allInnerTexts(); ok('1. seule la parcelle de l’apporteur est proposée', O.filter((x) => /Parcelle Essai/.test(x)).length === 1 && /0042/.test(O[0]), O.slice(0, 4)); }
await page.keyboard.press('Escape'); await page.waitForTimeout(200); ok('1. « Voir toutes les parcelles »', await F.locator('[data-parcelles-toutes]').count() === 1);
await F.locator('[data-parcelles-toutes]').click(); ok('1. … et retour à celles de l’apporteur', await F.locator('[data-parcelles-toutes="oui"]').count() === 1); await F.locator('[data-parcelles-toutes]').click();
await F.locator('[data-brut]').fill('4300'); await F.locator('[data-brut]').press('Enter'); ok('1. du poids brut à la tare', await page.evaluate(() => document.activeElement.hasAttribute('data-tare')));
await F.locator('[data-tare]').fill('300'); await page.screenshot({ path: SC + '/shots/t285-formulaire.png' });
ok('1. site proposé au choix', await F.locator('[data-champ="siteId"]').count() === 1);
const siteV = F.getByLabel('Site de la pesée', { exact: true }); await siteV.selectOption(P.s2); await page.waitForTimeout(250);
await page.keyboard.press('Control+Enter'); await page.waitForTimeout(900);
{ const d = await lireDb(page); const o = d.ops[d.ops.length - 1]; ok('1. Ctrl + Entrée : pesée enregistrée, formulaire resté ouvert', d.ops.length === n0 + 1 && o.kg === 4000 && o.pesee.siteId === P.s2 && !!o.pesee.valide && await F.locator('[data-quai-derniere]').count() === 1, [d.ops.length - n0, o.pesee]);
  const t = await F.locator('[data-quai-derniere]').innerText(); ok('1. … dite avec son n°, son poids et l’apporteur', new RegExp(`n° ${o.pesee.num}`).test(t) && /4\s?000/.test(t) && /0042/.test(t), t); }
ok('1. pesée suivante : tare et site gardés, poids et apporteur vides', await F.locator('[data-tare]').inputValue() === '300' && await F.locator('[data-brut]').inputValue() === '' && await F.locator('[data-champ="apporteurId"] input').first().inputValue() === '' && await siteV.inputValue() === P.s2, [await F.locator('[data-tare]').inputValue(), await F.locator('[data-champ="apporteurId"] input').first().inputValue()]);
ok('1. le curseur revient sur l’apporteur', await page.evaluate(() => !!(document.activeElement.closest('[data-champ="apporteurId"]'))));
await F.locator('[data-quai-ticket]').click(); await page.waitForTimeout(600); { const t = await page.locator('[data-bon-pesee]').innerText(); ok('1. ticket ouvert par-dessus, avec le site et son adresse', /Centre Fictif Nord/.test(t) && /9 route Fictive/.test(t) && /Associé Essai 0042/.test(t), t.slice(0, 500)); await page.screenshot({ path: SC + '/shots/t285-ticket.png' }); }
await page.keyboard.press('Escape'); await page.waitForTimeout(400); ok('1. la saisie est toujours là', await F.locator('[data-peser-suivante]').count() === 1);
await F.locator('[data-quai-modifier]').click(); await page.waitForTimeout(500); ok('1. « Modifier » ouvre la pesée enregistrée', await page.locator('[role=dialog]').count() === 2 && await page.locator('[role=dialog]').last().locator('[data-netkg], [data-net]').count() > 0); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await F.locator('[data-quai-options] > summary').click(); await F.locator('[data-quai-ouvrir-ticket] input').uncheck(); await F.getByLabel('Garder pour la pesée suivante').selectOption('origine'); await page.waitForTimeout(200);
await F.locator('[data-champ="apporteurId"] input').first().click(); await page.keyboard.type('Associé Essai 0007'); await page.waitForTimeout(350); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
await F.locator('[data-brut]').fill('2300'); await F.locator('[data-peser-suivante]').click(); await page.waitForTimeout(900);
ok('1. « même livraison » : l’apporteur est gardé, le curseur sur le poids brut', /0007/.test(await F.locator('[data-champ="apporteurId"] input').first().inputValue()) && await page.evaluate(() => document.activeElement.hasAttribute('data-brut')), await F.locator('[data-champ="apporteurId"] input').first().inputValue());
await F.locator('[data-brut]').fill('1300'); await F.locator('button', { hasText: 'Peser et valider' }).click(); await page.waitForTimeout(900);
ok('1. « Peser et valider » sans ouvrir le ticket (réglage)', await page.locator('[role=dialog]').count() === 0 && (await lireDb(page)).ops.length === n0 + 3, [await page.locator('[role=dialog]').count(), (await lireDb(page)).ops.length - n0]);
await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(400); await F.locator('[data-peser-suivante]').click(); await page.waitForTimeout(500);
ok('1. sans poids : refus sous le champ, rien d’enregistré', (await lireDb(page)).ops.length === n0 + 3 && await F.locator('.champ-erreur').count() >= 1); await fermerTout(page);
// filtres
await page.locator('[data-pesees-apporteur] input').click(); await page.keyboard.type('Z-0042'); await page.waitForTimeout(350); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
const nAp = await page.locator('main [data-num-pesee]').count(); ok('1. filtre par apporteur', nAp === 4 || nAp === 3, nAp);
// tickets en lot
await page.locator('[data-tickets-choisir]').click(); await page.waitForTimeout(300); await page.locator('[data-tickets-prendre="apporteur"]').click(); await page.waitForTimeout(200);
ok('1. tickets de cet apporteur cochés', await page.locator(`[data-tickets-barre="${nAp}"]`).count() === 1 && await page.locator('[data-ticket-choisir]:checked').count() === nAp);
await page.locator('[data-tickets-voir]').click(); await page.waitForTimeout(900); ok('1. un seul aperçu, un ticket par pesée', await page.locator('[data-tickets-lot] [data-ticket-lot]').count() === nAp); await page.screenshot({ path: SC + '/shots/t285-lot.png' });
{ const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('[role=dialog]').last().locator('button', { hasText: 'PDF' }).first().click()]); const f = SC + '/t285-tickets.pdf'; await dl.saveAs(f); const s = fs.readFileSync(f).toString('latin1'); const N = await page.evaluate(async (b) => { const L = await loadPdfLib(); return (await L.PDFDocument.load(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)))).getPageCount(); }, fs.readFileSync(f).toString('base64')); ok('1. PDF : un ticket par page', s.startsWith('%PDF') && N === nAp, N); }
await page.waitForTimeout(600); { const d = await lireDb(page); ok('1. impression notée, pesées inchangées', (d.ticketsImprimes || []).length === 1 && d.ticketsImprimes[0].pesees.length === nAp, d.ticketsImprimes); }
await page.locator('[role=dialog]').last().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(400); ok('1. « ticket imprimé le … » dans la liste', await page.locator('[data-ticket-imprime]').count() === nAp);
{ const t = await page.locator('[data-tickets-prendre="non"]').innerText(); ok('1. « pas encore imprimées » ne compte plus ces tickets', t.includes(`(${(await lireDb(page)).ops.filter((o) => o.type === 'apport' && o.pesee && String(o.date).startsWith('2026')).length - nAp})`), t); } await page.locator('[data-tickets-fermer]').click();
// site, bilan, journal
await page.locator('main .subtab', { hasText: 'Bilan' }).first().click(); await page.waitForTimeout(500); { const t0 = await page.locator('main').innerText(); await page.getByLabel('Bilan du site').selectOption(P.s2); await page.waitForTimeout(500); const t1 = await page.locator('main').innerText(); ok('1. bilan d’un site', t0 !== t1 && await page.locator(`[data-bilan-site="${P.s2}"]`).count() === 1 && /7\s?000/.test(t1), t1.slice(0, 400)); }
await page.locator('main .subtab', { hasText: 'Journal' }).first().click(); await page.waitForTimeout(600); ok('1. journal du pressoir par pages', await page.locator('[data-journal-pressoir-plus]').count() === 1 && await page.locator('main tbody tr').count() <= 52, await page.locator('main tbody tr').count());
// recherche de l'en-tête
await page.locator('[data-recherche-globale] input').first().fill('Z-0042'); await page.waitForTimeout(900); { const O = await page.locator('[data-recherche-globale] [role=option]').allInnerTexts(); ok('1. recherche de l’en-tête : la personne d’abord', /Associé Essai 0042/.test(O[0] || ''), O.slice(0, 3)); }
await page.keyboard.press('Enter'); await page.waitForTimeout(600); ok('1. sa fiche s’ouvre', await page.locator('[data-partenaire-fiche]').count() === 1 && /Z-0042/.test(await page.locator('[data-partenaire-fiche]').innerText()) && await page.locator('[data-partenaire-tickets]').count() === 1); await page.screenshot({ path: SC + '/shots/t285-partenaire.png' });
await page.locator('[data-partenaire-peser]').click(); await page.waitForTimeout(600); ok('1. nouvelle pesée déjà à son nom', /0042/.test(await page.locator('[role=dialog]').last().locator('[data-champ="apporteurId"] input').first().inputValue())); await fermerTout(page);
ok('1. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
{ // ---------- 2. identifiants : profil « Quai / pesées », site habituel ; un seul site ; anglais au téléphone
const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true }); page.setDefaultTimeout(12000);
const P = await preparer(page); const prep = await page.evaluate(async ([MDP, s2]) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const h = await mdpEmpreinte(MDP, 1000); const a = securiteActiver(d, { identifiant: 'admin', nom: 'Admin Essai', mdp: h, secours: h }); const o = utilisateurSave(d, { identifiant: 'quai', nom: 'Quai Essai', profilId: 'pf_quai', siteId: s2, mdp: h, doitChanger: false }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); localStorage.setItem('oenotrack-langue', 'en'); return [a.ok, o.ok, o.msg]; }, [MDP, P.s2]);
ok('2. compte au profil « Quai / pesées »', prep[0] && prep[1], prep); await page.reload(); await page.waitForTimeout(1800);
await page.screenshot({ path: SC + '/shots/t285-login.png' }); await page.locator('[data-connexion] form input').first().fill('quai'); await page.locator('[data-connexion] form input[type=password]').first().fill(MDP); await page.keyboard.press('Enter'); await page.waitForTimeout(1800);
const mods = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const u = d.utilisateurs.find((x) => x.identifiant === 'quai'); return ['pressoir', 'ops', 'params', 'intrants'].map((m) => moduleAutorise(d, u.id, m)); }); ok('2. pressoir ouvert, le reste fermé', JSON.stringify(mods) === '[true,false,false,false]', mods);
await page.click('#tab-pressoir'); await page.waitForTimeout(700); await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(600); const F = page.locator('[role=dialog]').first();
{ const t = await F.innerText(); ok('2. anglais : libellés traduits', /Weigh and next/i.test(t) && /More fields/i.test(t) && /Weighing site/i.test(t) && !/Plus de champs|suivante|Site de la pesée/i.test(t), t.slice(0, 900)); }
ok('2. site habituel proposé', await F.locator('[data-champ="siteId"] select').inputValue() === P.s2);
await F.locator('[data-netkg]').fill('900'); await F.locator('[data-champ="apporteurId"] input').first().click(); await page.keyboard.type('0011'); await page.waitForTimeout(400); await page.locator('[role=option]').first().click(); await page.waitForTimeout(300);
ok('2. boutons du bas visibles au téléphone', await F.locator('[data-peser-suivante]').isVisible()); await page.screenshot({ path: SC + '/shots/t285-tel.png' });
const n0 = (await lireDb(page)).ops.length; await F.locator('[data-peser-suivante]').click(); await page.waitForTimeout(900); { const d = await lireDb(page); const o = d.ops[d.ops.length - 1]; ok('2. pesée enregistrée par le quai, sur son site', d.ops.length === n0 + 1 && o.pesee.siteId === P.s2 && o.kg === 900, o.pesee); }
ok('2. pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= 391)); await page.screenshot({ path: SC + '/shots/t285-tel2.png' });
await fermerTout(page); await page.waitForTimeout(300); await page.screenshot({ path: SC + '/shots/t285-tel3.png' });
ok('2. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
{ // ---------- 3. un seul site : aucun champ de plus ; formulaire déjà personnalisé intact
const { browser, page, errors } = await open({ viewport: { width: 1200, height: 900 } }); page.setDefaultTimeout(12000);
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.sites = [d.sites[0]]; d.contenants = d.contenants.filter((c) => c.siteId === d.sites[0].id); d.formulaires = [...(d.formulaires || []).filter((x) => x.id !== 'pesee'), { id: 'pesee', champs: { notes: { vis: 'masque' } }, perso: [] }]; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }); await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-pressoir'); await page.waitForTimeout(600); await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500); const F = page.locator('[role=dialog]').first();
ok('3. un seul site : champ caché', await F.locator('[data-champ="siteId"]').count() === 0); ok('3. formulaire personnalisé : rien n’est rangé, ses champs restent', await F.locator('[data-pesee-plus]').count() === 0 && await F.getByLabel('Heure de cueillette').isVisible());
ok('3. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
