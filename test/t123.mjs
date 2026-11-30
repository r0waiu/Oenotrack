// 0.60.0-alpha.1 : codification des lots — assistant IA avec documents (procédure .docx fictive lue sur l'appareil, Word protégé refusé),
// aperçu et accord à chaque envoi, revue stade par stade (accepter, préciser, tout accepter, enregistrer), chaîne type « négoce », règle
// d'un seul stade, frise de la vue d'ensemble, anglais, téléphone. Service d'IA simulé ; données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { codificationDocs: true }, consentements: { codificationDocs: '2026-01-01T00:00:00Z' } };
const init = (lg) => `try { localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${lg ? `if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}`;

// ---- document .docx fictif (archive zip, entrée compressée) et Word protégé (en-tête CFB)
const enc = new TextEncoder(); const u16 = (n) => [n & 255, (n >> 8) & 255]; const u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
async function zip(entrees) {
  const parts = []; const centre = []; let off = 0;
  for (const [nom, txt0] of entrees) { const n = enc.encode(nom); const brut = enc.encode(txt0); const data = await deflate(brut);
    const loc = [...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(8), ...u16(0), ...u16(0), ...u32(0), ...u32(data.length), ...u32(brut.length), ...u16(n.length), ...u16(0)];
    parts.push(Uint8Array.from(loc), n, data); centre.push([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(8), ...u16(0), ...u16(0), ...u32(0), ...u32(data.length), ...u32(brut.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off), ...n]);
    off += loc.length + n.length + data.length; }
  const cd = Uint8Array.from(centre.flat()); const eocd = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entrees.length), ...u16(entrees.length), ...u32(cd.length), ...u32(off), ...u16(0)]);
  return Buffer.concat([...parts.map((p) => Buffer.from(p)), Buffer.from(cd), Buffer.from(eocd)]);
}
const p = (t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
const DOCX = `${SC}/procedure-codification-fictive.docx`; const PROTEGE = `${SC}/codes-confidentiels-fictifs.docx`;
fs.writeFileSync(DOCX, await zip([['[Content_Types].xml', '<Types/>'], ['word/document.xml', `<w:document><w:body>${p('PROCÉDURE FICTIVE — CODIFICATION DES LOTS')}${p('Assemblage : L, dépôt, millésime sur deux chiffres, revendication C / B, cuvée.')}${p('Après fermentation : cépages, millésime, revendication, numéro de cuve.')}</w:body></w:document>`]]));
fs.writeFileSync(PROTEGE, Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]));

// ---- service d'IA simulé
const envois = [];
const REP_TOUT = { regles: [
  { stade: 'assemblage', note: 'Proposition fictive : L, dépôt, millésime, revendication, cuvée.', briques: [{ type: 'texte', valeur: 'L' }, { type: 'choix', table: 'N1', nom: 'dépôt' }, { type: 'millesime', chiffres: 2, mode: 'majoritaire', sep: '' }, { type: 'variable', variable: 'revendication', rendu: 'table', table: 'N2' }, { type: 'choix', table: 'N3', nom: 'cuvée' }] },
  { stade: 'vinification', note: 'Proposition fictive.', briques: [{ type: 'variable', variable: 'cepages', rendu: 'court', sep: '' }, { type: 'millesime', chiffres: 2, mode: 'tous', sep: '' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 2, raz: 'annee' }] }],
  tables: [{ code: 'N1', nom: 'Dépôt (IA fictive)', source: 'libre', lignes: [{ libelle: 'Notre cave', code: '1' }] }, { code: 'N2', nom: 'Revendication (IA fictive)', source: 'revendication', lignes: [{ valeur: 'conv', code: 'C' }, { valeur: 'bio', code: 'B' }] }, { code: 'N3', nom: 'Cuvée (IA fictive)', source: 'libre', lignes: [{ libelle: 'Brut', code: 'BR' }] }],
  remarques: ['Le dépôt n’est décrit que pour la cave (remarque fictive).'] };
const REP_VINIF = { regles: [{ stade: 'vinification', note: 'Corrigée : compteur par vendange.', briques: [{ type: 'variable', variable: 'cepages', rendu: 'court', sep: '' }, { type: 'millesime', chiffres: 2, mode: 'tous', sep: '' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 2, raz: 'campagne' }] }] };
const REP_HAB = { regles: [{ stade: 'habillage', note: 'Habillage fictif.', briques: [{ type: 'texte', valeur: 'H' }, { type: 'date', champ: 'annee', chiffres: 2 }, { type: 'compteur', chiffres: 3, raz: 'annee' }] }] };
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  const b = JSON.parse(route.request().postData() || '{}'); envois.push(b); const t = String(b.messages && b.messages[0] && b.messages[0].content || '');
  const val = /Stade à régler : vinification/.test(t) ? REP_VINIF : /Stade à régler : habillage/.test(t) ? REP_HAB : REP_TOUT;
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(val) }], stop_reason: 'end_turn' }) });
  return true;
};
const contenu = (b) => (b ? `${b.system}\n${b.messages[0].content}` : '');

{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const ov = () => page.locator('.overlay').last(); const d0 = await db(); const nomEx = ((d0.apporteurs || [])[0] || {}).nom || 'sans-nom';
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  ok('Vue d’ensemble : frise de la chaîne des stades (8 étapes), cartes par stade', (await page.locator('[data-codif-frise] [data-codif-frise-etape]').count()) === 8 && (await page.locator('[data-codif-ensemble-stade]').count()) >= 17);
  await page.getByRole('tab', { name: /chaînes types/ }).click(); await page.waitForTimeout(300);
  ok('Onglet « 🤖 Assistant IA & chaînes types » : description, portée, documents, deux chaînes types', (await page.locator('[data-codif-ia-description]').count()) === 1 && (await page.locator('[data-codif-ia-portee]').count()) === 1 && (await page.locator('[data-codif-chaine]').count()) === 2);
  await page.locator('[data-codif-ia-description]').fill('Nous codons l’assemblage avec L, le dépôt, le millésime, la revendication et la cuvée (description fictive).');
  await page.locator('[data-codif-ia-fichier]').setInputFiles([DOCX, PROTEGE]); await page.waitForTimeout(800);
  ok('Documents : .docx lu sur l’appareil (caractères lus), Word protégé refusé avec la raison', (await page.locator('[data-codif-ia-doc="ok"]').count()) === 1 && /caractères lus/.test(await txt(page.locator('[data-codif-ia-doc="ok"]'))) && (await page.locator('[data-codif-ia-doc="refuse"]').count()) === 1 && /mot de passe/.test(await txt(page.locator('[data-codif-ia-doc="refuse"]'))), await txt(page.locator('[data-codif-ia-docs]')));
  await page.locator('[data-ia-bouton="codificationDocs"]').click(); await page.waitForTimeout(500);
  const ap = page.locator('[data-ia-apercu="codificationDocs"]');
  ok('Envoi : aperçu de ce qui part (texte du document), sans « ne plus demander » — même avec un accord ancien', (await ap.count()) === 1 && /PROCÉDURE FICTIVE/.test(await txt(ap)) && (await page.locator('[data-ia-toujours]').count()) === 0 && envois.length === 0);
  await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-codif-revue]', { timeout: 8000 }).catch(() => {});
  const b1 = envois[0];
  ok('… envoi : description, texte du .docx, stades et listes ; jamais le document protégé ni les partenaires', !!b1 && /description fictive/.test(contenu(b1)) && /Assemblage : L, dépôt/.test(contenu(b1)) && !/codes-confidentiels/.test(contenu(b1)) && !contenu(b1).includes(nomEx) && /mout_recu \|/.test(contenu(b1)));
  const cartes = page.locator('[data-codif-prop]');
  ok('Revue : une carte par stade proposé (code d’exemple en étiquette, tuiles, tables à créer), remarques de l’IA, rien d’enregistré', (await cartes.count()) === 2 && (await page.locator('[data-codif-prop="assemblage"] [data-codif-prop-code]').count()) === 1 && (await page.locator('[data-codif-prop="assemblage"] [data-codif-tuiles] .codif-tuile').count()) === 5 && /Dépôt \(IA fictive\)/.test(await txt(page.locator('[data-codif-prop="assemblage"]'))) && /remarque fictive/.test(await txt(page.locator('[data-codif-revue]'))) && !((await db()).codifRegles || []).some((r) => r.id === 'assemblage'));
  await page.locator('[data-codif-prop="assemblage"] [data-codif-prop-accepter]').click(); await page.waitForTimeout(150);
  ok('… « Accepter » marque la carte', (await page.locator('[data-codif-prop="assemblage"]').getAttribute('data-codif-prop-etat')) === 'accepte');
  // préciser un stade : nouvel envoi (aperçu à nouveau), règle remplacée
  await page.locator('[data-codif-prop="vinification"] [data-codif-prop-preciser]').click(); await page.locator('[data-codif-prop="vinification"] textarea').fill('Le compteur repart à chaque vendange (précision fictive).');
  await page.locator('[data-codif-prop="vinification"] [data-ia-bouton="codificationDocs"]').click(); await page.waitForTimeout(400);
  ok('Préciser : l’aperçu est redemandé à chaque envoi', (await page.locator('[data-ia-apercu="codificationDocs"]').count()) === 1);
  await page.locator('[data-ia-unefois]').click(); await page.waitForTimeout(800);
  ok('… envoi limité au stade, avec la précision et la règle d’avant ; carte remplacée (compteur par vendange)', envois.length === 2 && /Stade à régler : vinification/.test(contenu(envois[1])) && /précision fictive/.test(contenu(envois[1])) && /Corrigée/.test(await txt(page.locator('[data-codif-prop="vinification"]'))) && /vendange/i.test(await txt(page.locator('[data-codif-prop="vinification"]'))));
  await page.screenshot({ path: `${SC}/shots/t123-revue.png`, fullPage: true });
  await page.locator('[data-codif-revue-tout]').click(); await page.getByLabel('Date d’effet des règles acceptées').fill('2027-01-01');
  await page.locator('[data-codif-revue-enregistrer]').click(); await page.waitForTimeout(500);
  let d = await db(); const ra = (d.codifRegles || []).find((r) => r.id === 'assemblage'); const rv = (d.codifRegles || []).find((r) => r.id === 'vinification');
  ok('Enregistrer les règles acceptées : deux versions datées avec la trace « IA », tables de l’IA créées', ra && rv && ra.versions[0].des === '2027-01-01' && ra.versions[0].ia && ra.versions[0].ia.usage === 'codificationDocs' && rv.versions[0].briques.find((b) => b.type === 'compteur').raz === 'campagne' && ['Dépôt (IA fictive)', 'Revendication (IA fictive)', 'Cuvée (IA fictive)'].every((n) => d.codifTables.some((t) => t.nom === n)) && (await page.locator('[data-codif-revue]').count()) === 0);
  // chaîne type « négoce »
  await page.locator('[data-codif-chaine-ok="negoce"]').click(); await page.waitForTimeout(500);
  ok('Chaîne type « négoce » : huit cartes, tables d’exemple sans marque réelle', (await page.locator('[data-codif-prop]').count()) === 8 && !/charpentier|cattier/i.test(await txt(page.locator('[data-codif-revue]'))));
  await page.locator('[data-codif-prop="degorgement"] [data-codif-prop-accepter]').click(); await page.locator('[data-codif-prop="tirage"] [data-codif-prop-refuser]').click();
  await page.getByLabel('Date d’effet des règles acceptées').fill('2027-02-01'); await page.locator('[data-codif-revue-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db(); const rg = (d.codifRegles || []).find((r) => r.id === 'degorgement');
  ok('… seule la règle acceptée est enregistrée (dégorgement avec la mention de dosage), trace de la chaîne ; la refusée ne l’est pas', rg && rg.versions.some((v) => v.modele === 'negoce' && v.briques.some((b) => b.variable === 'dosageMention')) && !(d.codifRegles || []).some((r) => r.id === 'tirage' && r.versions.some((v) => v.modele === 'negoce')));
  // ajuster dans l'atelier
  await page.locator('[data-codif-chaine-ok="maison"]').click(); await page.waitForTimeout(500);
  await page.locator('[data-codif-prop="habillage"] [data-codif-prop-ajuster]').click(); await page.waitForTimeout(400);
  ok('Ajuster : l’atelier s’ouvre dans une fiche avec la règle proposée', (await ov().locator('[data-codif-editeur]').count()) === 1 && (await ov().locator('[data-codif-segments] [data-codif-brique]').count()) === 4);
  await ov().locator('[data-codif-ajouter="sep"]').click(); await page.waitForTimeout(150); await ov().getByRole('button', { name: 'Garder cette règle' }).click(); await page.waitForTimeout(300);
  ok('… « Garder cette règle » : carte acceptée, règle modifiée (5 éléments)', (await page.locator('[data-codif-prop="habillage"]').getAttribute('data-codif-prop-etat')) === 'accepte' && (await page.locator('[data-codif-prop="habillage"] [data-codif-tuiles] .codif-tuile').count()) === 5);
  await page.getByRole('button', { name: 'Abandonner' }).click(); await page.waitForTimeout(300);
  // un seul stade depuis « Règles par stade »
  await page.getByRole('tab', { name: 'Règles par stade' }).click(); await page.waitForTimeout(200); await page.locator('[data-codif-choix-stade="habillage"]').click(); await page.waitForTimeout(200);
  ok('Stade : quatre façons de commencer, dont « 🤖 Avec l’IA et vos documents »', (await page.locator('[data-codif-commencer] button').count()) === 4 && (await page.locator('[data-codif-ia-stade]').count()) === 1);
  await page.locator('[data-codif-ia-stade]').click(); await page.waitForTimeout(300);
  await ov().locator('[data-codif-ia-description]').fill('H, l’année, un numéro sur trois chiffres (fictif).'); await ov().locator('[data-ia-bouton="codificationDocs"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-ia-unefois]').click(); await page.waitForTimeout(800);
  ok('… demande limitée au stade, une carte', /Stade à régler : habillage/.test(contenu(envois[envois.length - 1])) && (await page.locator('[data-codif-prop="habillage"]').count()) === 1);
  await page.locator('[data-codif-prop="habillage"] [data-codif-prop-accepter]').click(); await page.getByLabel('Date d’effet des règles acceptées').fill('2027-03-01'); await page.locator('[data-codif-revue-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db();
  ok('… règle du stade enregistrée (trace IA), fiche refermée, versions listées', ((d.codifRegles || []).find((r) => r.id === 'habillage') || { versions: [] }).versions.some((v) => v.des === '2027-03-01' && v.ia) && (await page.locator('.overlay').count()) === 0 && /2027/.test(await txt(page.locator('[data-codif-stade="habillage"]'))));
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{ // ---- anglais
  const { browser, page, errors } = await open({ init: init('en'), routes, viewport: { width: 1360, height: 900 }, locale: 'en-US' });
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  await page.getByRole('tab', { name: /template chains/ }).click(); await page.waitForTimeout(300);
  await page.locator('[data-codif-chaine-ok="negoce"]').click(); await page.waitForTimeout(500);
  const t = await txt(page.locator('[data-codification]'));
  ok('Anglais : assistant, chaînes types et revue traduits', /Describe your coding to the AI|Rules of the template chain/.test(t) && /Save accepted rules/.test(t) && /Adjust in the workshop/.test(t) && !/Enregistrer les règles acceptées|Ajuster dans l’atelier|Décidez stade par stade/.test(t), t.slice(0, 300));
  ok('… aucune erreur', errors.length === 0, errors);
  await browser.close();
}
{ // ---- téléphone
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 390, height: 844 }, mobile: true });
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  const l1 = await largeur(page); await page.getByRole('tab', { name: /chaînes types/ }).click(); await page.waitForTimeout(300); const l2 = await largeur(page);
  await page.locator('[data-codif-chaine-ok="negoce"]').click(); await page.waitForTimeout(500); const l3 = await largeur(page);
  await page.screenshot({ path: `${SC}/shots/t123-tel.png`, fullPage: true });
  ok('Téléphone : vue d’ensemble (frise défilante), assistant et revue sans débordement (390 px)', l1 <= 391 && l2 <= 391 && l3 <= 391, { l1, l2, l3 });
  ok('… aucune erreur', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t123)');
process.exitCode = ko ? 1 : 0;
