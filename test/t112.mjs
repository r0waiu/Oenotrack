// 0.55.0-alpha.1 : carte du cadastre — Vignoble › Parcelles « 🗺 Carte du cadastre » : commune ajoutée par son code, téléchargement après
// confirmation (cadastre Etalab et aires AOC simulés, données fictives), rien demandé avant, carte (fond neutre, sources citées),
// recherche par référence, parcelle créée depuis le cadastre (contour, surface), appellation proposée d'après l'aire ;
// Paramètres › Carte & cadastre (fond IGN, sources) ; anglais.
import { open, vignoble } from './ui.mjs'; import fs from 'fs'; import zlib from 'zlib';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const carre = (x, y, c) => ({ type: 'Polygon', coordinates: [[[x, y], [x + c, y], [x + c, y + c], [x, y + c], [x, y]]] });
const CAD = { type: 'FeatureCollection', features: [12, 13, 14].map((n, i) => ({ type: 'Feature', id: `33999000AB00${n}`, geometry: carre(-0.5 + i * 0.002, 44.8, 0.0015), properties: { id: `33999000AB00${n}`, commune: '33999', prefixe: '000', section: 'AB', numero: String(n), contenance: 6000 + i * 100 } })) };
const AOC = { type: 'FeatureCollection', numberMatched: 1, features: [{ type: 'Feature', geometry: carre(-0.501, 44.799, 0.01), properties: { denom: 'Bordeaux,Graves' } }] };
const appels = [];
const routes = async (route, u) => {
  if (u.startsWith('https://cadastre.s3.rbx.io.cloud.ovh.net/?list-type')) { appels.push('liste'); await route.fulfill({ contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: '<ListBucketResult><CommonPrefixes><Prefix>etalab-cadastre/2026-06-01/</Prefix></CommonPrefixes><CommonPrefixes><Prefix>etalab-cadastre/2026-09-01/</Prefix></CommonPrefixes></ListBucketResult>' }); return true; }
  if (u.startsWith('https://cadastre.s3.rbx.io.cloud.ovh.net/etalab-cadastre/2026-09-01/geojson/communes/33/33999/')) { appels.push('cadastre'); await route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: zlib.gzipSync(Buffer.from(JSON.stringify(CAD))) }); return true; }
  if (u.startsWith('https://data.geopf.fr/wfs')) { appels.push('aires'); await route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(AOC) }); return true; }
  if (u.startsWith('https://data.geopf.fr/wmts')) { appels.push('fond'); await route.fulfill({ status: 404, body: '' }); return true; }
  return false;
};
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, routes, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const parcelles = async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await vignoble(page, 'Parcelles'); await page.waitForTimeout(400); };

// 1. section de la carte, rien n'est demandé tant qu'on ne télécharge pas
await parcelles();
ok('Vignoble › Parcelles : section « 🗺 Carte du cadastre », aucune commune, aucun appel', (await page.locator('[data-carte-cadastre]').count()) === 1 && appels.length === 0);
await page.locator('[data-carte-commune-ajout]').click(); await page.waitForTimeout(200);
await page.locator('input[aria-label="Code INSEE"]').fill('33999'); await page.locator('[data-carte-code-ok]').click(); await page.waitForTimeout(300);
ok('téléchargement : confirmation qui dit ce qui est envoyé (code de la commune, emprise)', /seul le code de la commune/.test(await txt(page.locator('.overlay').last())) && appels.length === 0);
await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500);
let d = await db();
ok('… cadastre (millésime le plus récent) et aires AOC téléchargés, commune notée dans la base (millésime)', appels.includes('cadastre') && appels.includes('aires') && d.settings.carto && d.settings.carto.communes['33999'] && d.settings.carto.communes['33999'].millesime === '2026-09-01', { appels, carto: d.settings.carto });
let t = await txt(page.locator('[data-carte-etat]'));
ok('état de la commune : cadastre du 01/09/2026, 3 parcelles, 1 aire AOC', /01\/09\/2026/.test(t) && /3 parcelles/.test(t) && /1 aire\(s\) AOC/.test(t), t);
await page.waitForTimeout(1500);
ok('carte affichée (MapLibre, fond neutre : aucune tuile IGN demandée), sources citées', (await page.locator('[data-carte] canvas, [data-carte] .maplibregl-canvas').count()) >= 1 && !appels.includes('fond') && /DGFiP \/ Etalab/.test(await txt(page.locator('[data-carte-sources]'))) && /INAO \/ IGN/.test(await txt(page.locator('[data-carte-sources]'))), { appels });
await page.screenshot({ path: SC + '/shots/t112-carte.png' });
// 2. recherche, panneau, création de la parcelle, appellation proposée
await page.locator('[data-cad-recherche]').fill('AB 12'); await page.waitForTimeout(300);
await page.locator('[data-cad-resultat="33999000AB0012"]').click(); await page.waitForTimeout(300);
t = await txt(page.locator('[data-cad-parcelle]'));
ok('parcelle AB 0012 : surface 60,00 a, aires « Bordeaux », « Graves » (indicatives)', /AB 0012/.test(t) && /60,00 a/.test(t) && /Bordeaux/.test(t) && /Graves/.test(t), t);
const cru = page.locator('[data-cad-creer] input, [data-cad-creer] select').nth(1);
if ((await cru.evaluate((e) => e.tagName)) === 'SELECT') await cru.selectOption({ index: 1 }); else { await cru.click(); await page.waitForTimeout(200); await page.locator('[role=option]').first().click(); }
await page.waitForTimeout(200); await page.locator('[data-cad-creer-ok]').click(); await page.waitForTimeout(600);
d = await db(); const p = (d.parcelles || []).find((x) => x.cadastreRef && x.cadastreRef.idu === '33999000AB0012');
ok('parcelle créée depuis le cadastre : contour, référence, surface 60 a, millésime', p && p.geo && p.surface === 60 && p.cadastreRef.millesime === '2026-09-01' && p.nom === 'AB 0012', p);
await page.locator('[data-cad-appellation="Graves"]').click(); await page.waitForTimeout(600);
d = await db(); const p2 = d.parcelles.find((x) => x.id === p.id); const ap = (d.lists.appellations || []).find((a) => a.id === p2.appellationId);
ok('appellation proposée appliquée (Graves ajoutée depuis le référentiel), aire gardée', ap && /Graves/.test(ap.label) && p2.aireAoc && p2.aireAoc.denoms.includes('Graves'), { p2, ap });
// 3. Paramètres › Carte & cadastre
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="carte"]').click(); await page.waitForTimeout(300);
t = await txt(page.locator('[data-carte-reglages]'));
ok('Paramètres › Carte & cadastre : fond IGN désactivé, commune listée, sources et licences', !(await page.locator('[data-carte-reglages] input[type=checkbox]').first().isChecked()) && /33999/.test(t) && /Licence Ouverte 2\.0/.test(t), t.slice(0, 300));
await page.locator('[data-carte-reglages] input[type=checkbox]').first().check(); await page.waitForTimeout(400);
d = await db(); ok('fond IGN activé (tracé)', d.settings.carto.fondIgn === true && !!d.settings.carto.le);
await parcelles(); await page.waitForTimeout(2500);
ok('fond IGN activé : tuiles demandées à l’IGN, mention « © IGN »', appels.includes('fond') && /© IGN/.test(await txt(page.locator('[data-carte-sources]'))), { appels });
ok('aucune erreur', !errors.filter((e) => !/404|Failed to load resource/.test(e)).length, errors);
// 4. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(400);
t = await txt(page.locator('[data-carte-cadastre]'));
ok('anglais : « Cadastre map », « Update »', /Cadastre map/.test(t) && /Update/.test(t), t.slice(0, 300));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt112 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
