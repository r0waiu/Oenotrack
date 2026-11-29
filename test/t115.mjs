// 0.58.0-alpha.1 : Paramètres › Assistant IA (guide « modèle installé sur cet ordinateur » : étapes, commande, détection simulée d'Ollama,
// modèle choisi, test ; assistant commun « modèle de chaque ordinateur ») ; carte du cadastre (« 📍 Localiser », carte centrée et parcelle
// en évidence, référence cadastrale ⇄ parcelles reliées dans les deux sens, confirmation avant de délier) ; échelle des crus sans
// préréglages ; pesée filtrée par l'aire de l'appellation (case « hors de l'aire ») ; réunion en lot de cuve proposée et enregistrée ;
// anglais ; téléphone. Données fictives (jeu d'exemple ; cadastre et service d'IA simulés).
import { open, vignoble } from './ui.mjs'; import fs from 'fs'; import zlib from 'zlib';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const carre = (x, y, c) => ({ type: 'Polygon', coordinates: [[[x, y], [x + c, y], [x + c, y + c], [x, y + c], [x, y]]] });
const CAD = { type: 'FeatureCollection', features: [12, 13, 14].map((n, i) => ({ type: 'Feature', id: `33999000AB00${n}`, geometry: carre(-0.5 + i * 0.002, 44.8, 0.0015), properties: { id: `33999000AB00${n}`, commune: '33999', prefixe: '000', section: 'AB', numero: String(n), contenance: 6000 + i * 100 } })) };
const AOC = { type: 'FeatureCollection', numberMatched: 1, features: [{ type: 'Feature', geometry: carre(-0.501, 44.799, 0.01), properties: { denom: 'Bordeaux' } }] };
const appels = [];
const cors = { 'access-control-allow-origin': '*' };
const routes = async (route, u) => {
  if (u.startsWith('https://cadastre.s3.rbx.io.cloud.ovh.net/?list-type')) { await route.fulfill({ contentType: 'application/xml', headers: cors, body: '<ListBucketResult><CommonPrefixes><Prefix>etalab-cadastre/2026-09-01/</Prefix></CommonPrefixes></ListBucketResult>' }); return true; }
  if (u.startsWith('https://cadastre.s3.rbx.io.cloud.ovh.net/etalab-cadastre/2026-09-01/geojson/communes/33/33999/')) { await route.fulfill({ contentType: 'application/octet-stream', headers: cors, body: zlib.gzipSync(Buffer.from(JSON.stringify(CAD))) }); return true; }
  if (u.startsWith('https://data.geopf.fr/wfs')) { await route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify(AOC) }); return true; }
  // modèle local simulé : Ollama démarré et autorisé, LM Studio absent
  if (u === 'http://localhost:11434/v1/models') { appels.push('ollama-models'); await route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ object: 'list', data: [{ id: 'gemma3:4b' }, { id: 'gemma3:12b' }] }) }); return true; }
  if (u === 'http://localhost:11434/v1/chat/completions') { appels.push('ollama-chat'); await route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ choices: [{ message: { content: 'Connexion réussie (gemma3:4b)' } }] }) }); return true; }
  if (u.startsWith('http://localhost:1234')) { await route.abort(); return true; }
  return false;
};
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, routes, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();
const params = async (item) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator(`[data-params-item="${item}"]`).click(); await page.waitForTimeout(400); };

// ---- 1 et 2 : assistant IA — liste des modèles (t41) ; modèle installé sur l'ordinateur
await params('ia');
ok('2 : encart « 🖥 Modèle d’IA installé sur cet ordinateur » (sans compte ni clé)', (await page.locator('[data-ia-local]').count()) === 1 && /sans compte ni clé/i.test(await txt(page.locator('[data-ia-local]'))));
ok('2 : plus d’adresse technique dans l’encart du niveau 2 (renvoi au guide)', !/11434/.test(await txt(page.locator('[data-ia-usages]'))) && /Installer et relier pas à pas/.test(await txt(page.locator('[data-ia-usages]'))));
await page.locator('[data-ia-local-guide]').click(); await page.waitForTimeout(400);
let f = ov(); let t = await txt(f);
ok('2 : guide en quatre étapes (installer, modèle, autoriser, relier) avec le lien officiel', (await f.locator('[data-ia-local-etape]').count()) === 4 && (await f.locator('a[href="https://ollama.com/download"]').count()) === 1, t.slice(0, 300));
ok('2 : commande d’autorisation remplie avec l’adresse de cette page, bouton « Copier »', /OLLAMA_ORIGINS/.test(await txt(f.locator('[data-ia-local-commande]').nth(1))) && /app\.test/.test(await txt(f.locator('[data-ia-local-commande]').nth(1))) && (await f.locator('button', { hasText: 'Copier' }).count()) >= 1);
await f.locator('[data-ia-local-outil="lmstudio"]').click(); await page.waitForTimeout(200);
ok('2 : LM Studio — démarrer le serveur, « Enable CORS », lien officiel', /Enable CORS/.test(await txt(f)) && (await f.locator('a[href="https://lmstudio.ai/download"]').count()) === 1);
await f.locator('[data-ia-local-outil="ollama"]').click(); await page.waitForTimeout(200);
await f.locator('[data-ia-local-detecter]').click(); await page.waitForTimeout(3500);
ok('2 : « 🔎 Détecter » — Ollama trouvé avec ses modèles, LM Studio introuvable', (await f.locator('[data-ia-local-etat="ollama:ok"]').count()) === 1 && (await f.locator('[data-ia-local-etat="lmstudio:absent"]').count()) === 1 && appels.includes('ollama-models'), await txt(f.locator('[data-ia-local-resultat]')).catch(() => ''));
ok('2 : premier modèle proposé', (await f.locator('input[data-ia-local-modele]').inputValue()) === 'gemma3:4b');
await f.locator('[data-ia-local-ok]').click(); await page.waitForTimeout(1500);
const cfg = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-ia') || '{}'));
ok('2 : « Utiliser ce modèle » — service compatible OpenAI à l’adresse locale, modèle gardé sur l’appareil, essai réussi', cfg.fournisseur === 'perso' && cfg.url === 'http://localhost:11434/v1' && cfg.local && cfg.local.modele === 'gemma3:4b' && appels.includes('ollama-chat') && /Connexion réussie/.test(await txt(f)), cfg);
await page.screenshot({ path: SC + '/shots/t115-ia-local.png' });
await f.getByRole('button', { name: 'Fermer' }).last().click(); await page.waitForTimeout(300);
ok('2 : encart « relié · Ollama · gemma3:4b »', /relié/.test(await txt(page.locator('[data-ia-local]'))) && /gemma3:4b/.test(await txt(page.locator('[data-ia-local]'))));
// assistant commun : modèle de chaque ordinateur
await page.locator('[data-ia-espace] button', { hasText: 'Régler l’assistant commun' }).click(); await page.waitForTimeout(300);
await page.locator('[data-ia-espace-local] input[type=checkbox]').check(); await page.waitForTimeout(200);
ok('2 : assistant commun « modèle installé sur chaque ordinateur » — plus de clé à saisir', !(await page.locator('[data-ia-espace] input[aria-label="Clé API commune"]').count()));
await page.locator('[data-ia-espace] button', { hasText: 'Enregistrer pour l’espace de travail' }).click(); await page.waitForTimeout(500);
let d = await db(); ok('… enregistré pour l’équipe (adresse locale, sans clé)', d.settings.ia && d.settings.ia.localPoste === true && d.settings.ia.fournisseur === 'perso' && !d.settings.ia.cle, d.settings.ia);

// ---- 7 : échelle des crus sans préréglages, appellations hors des listes
await params('listes');
ok('7 : Paramètres › Listes — plus de liste des appellations, lien vers Vignoble › Appellations', !(await page.locator('[data-liste-section="appellations"]').count()) && (await page.locator('[data-app-echelles-lien]').count()) === 1);
await vignoble(page, 'Crus'); await page.locator('main [data-vignoble-etape] details summary').first().click(); await page.waitForTimeout(200);
ok('7 : échelle des crus choisie d’après les appellations, plus de boutons de préréglage', /Échelle choisie d’après vos appellations/.test(await txt(page.locator('[data-echelle-auto]'))) && !(await page.locator('main [data-vignoble-etape] details button', { hasText: 'Bourgogne' }).count()));

// ---- 3, 4, 8 : carte du cadastre
await vignoble(page, 'Parcelles'); await page.waitForTimeout(300);
await page.locator('[data-carte-commune-ajout]').click(); await page.waitForTimeout(200);
await page.locator('input[aria-label="Code INSEE"]').fill('33999'); await page.locator('[data-carte-code-ok]').click(); await page.waitForTimeout(300);
await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(2500);
await page.locator('[data-cad-recherche]').fill('AB 12'); await page.waitForTimeout(300); await page.locator('[data-cad-resultat="33999000AB0012"]').click(); await page.waitForTimeout(300);
const cruIn = page.locator('[data-cad-creer] input, [data-cad-creer] select').nth(1);
if ((await cruIn.evaluate((e) => e.tagName)) === 'SELECT') await cruIn.selectOption({ index: 1 }); else { await cruIn.click(); await page.waitForTimeout(200); await page.locator('[role=option]').first().click(); }
await page.waitForTimeout(200); await page.locator('[data-cad-creer-ok]').click(); await page.waitForTimeout(800);
d = await db(); const p = d.parcelles.find((x) => x.cadastreRef && x.cadastreRef.idu === '33999000AB0012');
ok('parcelle créée depuis le cadastre', !!p);
await page.locator('[data-cad-parcelle] button', { hasText: 'Fermer' }).click().catch(() => {}); await page.waitForTimeout(200);
ok('8 : bouton « 📍 Localiser » sur la ligne de la parcelle reliée ; « non reliée » pour les autres', (await page.locator(`[data-parcelle-localiser="${p.id}"]`).count()) === 1);
await page.locator(`[data-parcelle-localiser="${p.id}"]`).click(); await page.waitForTimeout(1500);
ok('4 : carte centrée sur la parcelle et mise en évidence (bandeau 📍 et contour)', (await page.locator(`[data-carte-localisee="${p.id}"]`).count()) === 1 && (await page.locator(`[data-carte-cible="${p.id}"]`).count()) === 1 && /AB 0012/.test(await txt(page.locator('[data-carte-localisee]'))));
await page.locator('[data-carte-cadastre]').scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t115-carte-localisee.png' });
// fiche de la parcelle : référence cadastrale ⇄ parcelles reliées
const ligne = page.locator('main tr', { hasText: p.nom }).first(); await ligne.click(); await page.waitForTimeout(500); f = ov();
if (await f.locator('[data-parcelle-cad-commune]').count()) { await f.locator('input[aria-label="Code INSEE de la commune"]').fill('33999'); await f.locator('[data-parcelle-cad-commune] button', { hasText: 'OK' }).click(); await page.waitForTimeout(800); f = ov(); }
const champ = f.locator('label', { hasText: 'Référence cadastrale' }).locator('input');
await champ.fill('AB 0012, AB 13'); await page.waitForTimeout(500);
ok('8 : référence saisie dans la fiche → « À relier à l’enregistrement : AB 0013 »', /AB 0013/.test(await txt(f.locator('[data-parcelle-cad-ajouter]'))));
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
d = await db(); let pp = d.parcelles.find((x) => x.id === p.id);
ok('8 : … enregistrée : deux parcelles cadastrales reliées, texte réécrit', (pp.cadastreRefs || []).length === 2 && pp.cadastre === 'AB 0012, AB 0013', { refs: (pp.cadastreRefs || []).length, c: pp.cadastre });
await page.locator('main tr', { hasText: pp.nom }).first().click(); await page.waitForTimeout(500); f = ov();
await f.locator('label', { hasText: 'Référence cadastrale' }).locator('input').fill('AB 0013'); await page.waitForTimeout(400);
ok('8 : référence effacée → « à délier à l’enregistrement : AB 0012 »', /AB 0012/.test(await txt(f.locator('[data-parcelle-cad-retirer]'))));
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
ok('8 : confirmation avant de délier', /Délier des parcelles cadastrales/.test(await txt(ov())));
await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
d = await db(); pp = d.parcelles.find((x) => x.id === p.id);
ok('8 : … déliée : une seule parcelle cadastrale (AB 0013), contour et texte suivent', (pp.cadastreRefs || []).length === 1 && pp.cadastreRefs[0].numero === '13' && pp.cadastre === 'AB 0013', pp);

// ---- 10 : pesée filtrée par l'aire de l'appellation (base préparée par le moteur, dans la page)
await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); profilEnregistrer(b, { regions: ['champagne', 'bourgogne'], types: ['effervescent', 'blanc'] }, ''); vignobleAppellationAjouter(b, 'bourgogne:corton-charlemagne', ''); vignobleAppellationAjouter(b, 'champagne:champagne', ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); });
await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-pressoir'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: 'Pesées' }).first().click(); await page.waitForTimeout(300);
await page.locator('[aria-label="Année des vendanges"]').selectOption('2026').catch(() => {}); await page.waitForTimeout(250);
await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500); f = ov();
const appOpt = await f.locator('select[data-pesee-appellation] option', { hasText: 'Corton-Charlemagne' }).getAttribute('value');
await f.locator('select[data-pesee-appellation]').selectOption(appOpt); await page.waitForTimeout(400);
const crusOpts = async () => { const c = f.locator('input[aria-label="Cru (village)"]').first(); await c.click(); await page.waitForTimeout(300); const L = await page.locator('[role=listbox] [role=option]').allInnerTexts(); await page.keyboard.press('Escape'); await page.waitForTimeout(150); return L.join(' | '); };
let crus = await crusOpts();
ok('10 : Corton-Charlemagne — seuls les crus de son aire (Aloxe-Corton…), plus les villages champenois', /Aloxe-Corton/.test(crus) && !/Cramant/.test(crus) && crus.split(' | ').length <= 4, crus.slice(0, 300));
await f.locator('[data-pesee-hors-aire] input').check(); await page.waitForTimeout(300);
crus = await crusOpts(); ok('10 : « Afficher aussi hors de l’aire » rouvre toute la liste', /Cramant/.test(crus));
await page.keyboard.press('Escape'); await page.waitForTimeout(300); for (let i = 0; i < 2 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }

// ---- 11 : deux lots de moûts dans une cuve → réunion en lot de cuve
const cuve = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b, '2026-11-26'); const c = b.contenants.find((x) => x.statut !== 'archive' && !(R.contVol[x.id] > 0) && x.volMax >= 2000);
  const e = (v) => ({ cepageId: 'chard', fractionId: 'cuvee', cruId: '', qualifId: 'conv', volL: v, dests: [{ contenantId: c.id, volL: v }] });
  opSave(b, { type: 'entree_mout', date: '2026-11-20', apporteurId: '', ref: '', millesime: '2026', entrees: [e(600)], lots: [{ contenantId: c.id, code: 'M26-T115A' }] });
  opSave(b, { type: 'entree_mout', date: '2026-11-21', apporteurId: '', ref: '', millesime: '2026', entrees: [e(400)], lots: [{ contenantId: c.id, code: 'M26-T115B' }] });
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return { id: c.id, nom: c.nom }; });
await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-cuverie'); await page.waitForTimeout(500);
ok('11 : cuverie — « ⧉ cuve(s) avec plusieurs lots de moûts » et la cuve proposée', (await page.locator('[data-cuves-a-reunir]').count()) === 1 && (await page.locator(`[data-cuves-a-reunir] [data-reunir-cuve="${cuve.id}"]`).count()) === 1);
await page.locator(`[data-cuves-a-reunir] [data-reunir-cuve="${cuve.id}"]`).click(); await page.waitForTimeout(700); f = ov(); t = await txt(f);
ok('11 : formulaire « Réunion en lot de cuve » prérempli (deux sources, même cuve, code LC26-…)', /Réunion en lot de cuve/.test(t) && /LC26-/.test(await f.locator('input[aria-label="Code du lot"], [data-champ="code"] input').first().inputValue().catch(() => '')), t.slice(0, 300));
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800);
d = await db(); const reu = d.ops.find((o) => o.sousType === 'lot_cuve');
ok('11 : réunion enregistrée (assemblage de sous-type lot de cuve, deux sources) ; plus proposée', reu && reu.sources.length === 2 && reu.destId === cuve.id && !(await page.locator(`[data-cuves-a-reunir] [data-reunir-cuve="${cuve.id}"]`).count()), reu);
ok('aucune erreur', !errors.filter((e) => !/404|Failed to load resource|ERR_FAILED|net::/.test(e)).length, errors);

// ---- anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(400);
await params('ia'); t = await txt(page.locator('[data-ia-local]'));
ok('anglais : « AI model installed on this computer », « See the step-by-step guide again »', /AI model installed on this computer/.test(t) && /step-by-step guide/.test(t), t.slice(0, 300));
await browser.close();

// ---- téléphone : guide lisible sans défilement horizontal
{ const { browser: b2, page: p2 } = await open({ init, routes, mobile: true, viewport: { width: 390, height: 844 } });
  await p2.click('#tab-params'); await p2.waitForTimeout(400); await p2.locator('[data-params-item="ia"]').click(); await p2.waitForTimeout(500);
  await p2.locator('[data-ia-local-guide]').click(); await p2.waitForTimeout(500);
  const w = await p2.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : guide ouvert, aucune page plus large que l’écran', (await p2.locator('[data-ia-local-etape]').count()) === 4 && w <= 392, w);
  await p2.screenshot({ path: SC + '/shots/t115-tel.png' }); await b2.close(); }
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt115 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
