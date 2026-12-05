// 0.67.0-alpha.1 : Hygiène › Plan de nettoyage › « 🤖 Proposer un plan » d'après les documents de l'exploitation — usage de niveau 2
// désactivé par défaut (raison et activation sur place), documents déposés (.docx fictif, texte, photo, Word protégé refusé), FT déjà
// jointe à un produit d'hygiène cochée, consigne, aperçu à chaque envoi (sans « ne plus demander »), revue (doublon décoché, produit et
// local à créer, ligne qui ne vise qu'un local non retenu, remarques), ajout au plan (traces, document source, « à vérifier »), produit
// vérifié, anglais, téléphone. Service d'IA simulé (aucun réseau) ; données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: {}, consentements: { planNettoyageDocs: '2026-01-01T00:00:00Z' } };
const init = (lg) => `try { localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${lg ? `if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}`;

// ---- documents fictifs : protocole .docx (zip), consigne texte, Word protégé (en-tête CFB)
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
const DOCX = `${SC}/protocole-nettoyage-fictif.docx`; const TXT = `${SC}/consignes-bacs-fictives.txt`; const PROTEGE = `${SC}/protocole-protege-fictif.docx`; const PHOTO = `${SC}/affiche-nettoyage-fictive.png`;
fs.writeFileSync(DOCX, await zip([['[Content_Types].xml', '<Types/>'], ['word/document.xml', `<w:document><w:body>${p('PROTOCOLE FICTIF — NETTOYAGE DES CUVES INOX')}${p('Avant chaque remplissage : désinfectant PX fictif à 0,5 %, 10 min, rinçage, papier peroxyde.')}${p('Après vendanges : bacs de réception, détergent chloré fictif.')}</w:body></w:document>`]]));
fs.writeFileSync(TXT, 'CONSIGNES FICTIVES : bacs de réception lavés après les vendanges.');
fs.writeFileSync(PROTEGE, Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]));

// ---- service d'IA simulé
const envois = [];
const REP = { lignes: [
  { zone: 'cuverie', libelle: 'Cuves inox (protocole fictif)', cible: { type: 'contenants', formes: ['cuve'] }, action: 'desinfection', quand: [{ type: 'avantRemplissage' }], produits: [{ produit: 'N1', conc: 0.5, concUnite: '%' }], contact: '10 min', controle: 'peroxyde', attendu: '0', responsable: 'Caviste', source: 'protocole-nettoyage-fictif.docx' },
  { zone: 'cuverie', libelle: 'Cuves vidées (déjà au plan)', cible: { type: 'contenants', formes: ['cuve'] }, action: 'rincage', quand: [{ type: 'vidange' }], source: 'protocole-nettoyage-fictif.docx' },
  { zone: 'pressoir', libelle: 'Bacs de réception (fictifs)', cible: { type: 'locaux', locaux: ['L1'] }, action: 'nettoyage', quand: [{ type: 'apresVendanges' }], produits: [{ type: 'alcalin_chlore', conc: 2, concUnite: '%' }], source: 'consignes-bacs-fictives.txt' },
  { zone: 'autre', libelle: 'Ligne refusée', cible: { type: 'locaux', locaux: ['sol_cuverie'] }, action: 'magie', quand: [{ type: 'vidange' }] }],
  produits: [{ code: 'N1', nom: 'Désinfectant PX fictif', type: 'desinfectant', fabricant: 'Fabricant fictif', concMin: 0.3, concMax: 0.5, concUnite: '%', contact: '10 min', rincage: 'oui', source: 'protocole-nettoyage-fictif.docx' }],
  locaux: [{ code: 'L1', label: 'Bacs de réception (fictifs)', source: 'consignes-bacs-fictives.txt' }],
  remarques: ['Le protocole fictif cite un nettoyeur haute pression absent de l’inventaire.'] };
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  const b = JSON.parse(route.request().postData() || '{}'); envois.push(b);
  // 0.81 : un envoi par partie (chaque document, puis les images) — la réponse complète vient de la partie du protocole (et de la
  // proposition sans document) ; les autres parties ne proposent rien (sinon les lignes seraient en double)
  const c = contenu(b); const rep = /PROTOCOLE FICTIF/.test(c) || (images(b) === 0 && !/Partie \d+ sur \d+/.test(c)) ? REP : { lignes: [], produits: [], locaux: [], remarques: [] };
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(rep) }], stop_reason: 'end_turn' }) });
  return true;
};
const contenu = (b) => (b ? `${b.system}\n${typeof b.messages[0].content === 'string' ? b.messages[0].content : JSON.stringify(b.messages[0].content)}` : '');
const images = (b) => (b && Array.isArray(b.messages[0].content) ? b.messages[0].content.filter((x) => x && x.type === 'image').length : 0);
// FT fictive jointe à un produit d'hygiène de l'exemple (fichier rangé sur l'appareil, métadonnées dans la base)
const joindreFt = async (page) => {
  await page.evaluate(async () => {
    await docPut('dft129', new Blob(['FICHE TECHNIQUE FICTIVE — soude caustique : 2 % à 60 °C, 20 min, rinçage, papier pH.'], { type: 'text/plain' }));
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const ph = d.produitsHygiene[0];
    d.docs = [...(d.docs || []), { id: 'dft129', nom: 'ft-soude-fictive.txt', mime: 'text/plain', taille: 80, cat: 'ft', cible: { type: 'produitHygiene', id: ph.id } }];
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d));
  });
  await page.reload(); await page.waitForTimeout(1200);
};
const allerPlan = async (page) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage|Cleaning plan/ }).first().click(); await page.waitForTimeout(300); };

{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await page.screenshot({ path: PHOTO, clip: { x: 0, y: 0, width: 400, height: 300 } });
  await joindreFt(page);
  const d0 = await db(); const n0 = d0.planNettoyage.length; const nh0 = d0.produitsHygiene.length; const nl0 = d0.lists.locaux.length; const ph0 = d0.produitsHygiene[0].nom;
  const nomsCuves = d0.contenants.slice(0, 6).map((c) => c.nom).filter((n) => n && n.length > 4);
  await allerPlan(page);
  await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForSelector('[data-plan-ia-saisie]', { timeout: 5000 }).catch(() => {});
  ok('« 🤖 Proposer un plan » : fenêtre des documents (dépôt, fiches déjà jointes, consigne, deux propositions)', (await page.locator('[data-plan-ia-docs]').count()) === 1 && (await page.locator('[data-plan-ia-joint="dft129"]').count()) === 1 && (await page.locator('[data-plan-ia-consigne]').count()) === 1 && (await page.locator('[data-ia-bouton="planNettoyage"]').count()) === 1 && (await page.locator('[data-ia-bouton="planNettoyageDocs"]').count()) === 1);
  ok('… usage « d’après vos documents » désactivé par défaut : raison affichée et « Activer cet usage » sur place ; la proposition générique reste possible', (await page.locator('[data-ia-bouton="planNettoyageDocs"]').isDisabled()) && (await page.locator('[data-ia-refus="planNettoyageDocs"]').count()) === 1 && !(await page.locator('[data-ia-bouton="planNettoyage"]').isDisabled()));
  await page.locator('[data-ia-activer="planNettoyageDocs"]').click(); await page.waitForTimeout(300);
  ok('… activé : bouton encore grisé tant qu’aucun document n’est joint', (await page.locator('[data-ia-refus="planNettoyageDocs"]').count()) === 0 && (await page.locator('[data-ia-bouton="planNettoyageDocs"]').isDisabled()) && /Sans document/.test(await txt(page.locator('[data-plan-ia-condition]'))));
  await page.locator('[data-plan-ia-fichier]').setInputFiles([DOCX, TXT, PHOTO, PROTEGE]); await page.waitForTimeout(1500);
  const etats = await page.locator('[data-plan-ia-doc]').evaluateAll((L) => L.map((x) => x.getAttribute('data-plan-ia-doc')));
  ok('Documents lus sur l’appareil : .docx et texte (caractères lus), photo en image, Word protégé refusé avec la raison', etats.filter((x) => x === 'ok').length === 2 && etats.filter((x) => x === 'image').length === 1 && etats.filter((x) => x === 'refuse').length === 1 && /mot de passe/.test(await txt(page.locator('[data-plan-ia-doc="refuse"]'))), etats);
  await page.locator('[data-plan-ia-joint="dft129"] input[type=checkbox]').click(); await page.waitForTimeout(800); // lecture asynchrone : la case se coche une fois le document lu
  ok('FT déjà jointe au produit d’hygiène cochée : lue à son tour', /caractères lus/.test(await txt(page.locator('[data-plan-ia-joint="dft129"]'))));
  await page.locator('[data-plan-ia-consigne]').fill('Cuverie inox seulement (consigne fictive).');
  await page.locator('[data-ia-bouton="planNettoyageDocs"]').click(); await page.waitForTimeout(500);
  const ap = page.locator('[data-ia-apercu="planNettoyageDocs"]');
  ok('Envoi : aperçu de ce qui part (documents listés, texte complet, image), sans « ne plus demander » — même avec un accord ancien ; rien n’est encore parti', (await ap.count()) === 1 && (await page.locator('[data-ia-apercu-docs]').count()) === 1 && /PROTOCOLE FICTIF/.test(await txt(ap)) && (await page.locator('[data-ia-toujours]').count()) === 0 && (await ap.locator('img').count()) === 1 && envois.length === 0);
  const nAv = envois.length;
  await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-plan-ia-ligne]', { timeout: 8000 }).catch(() => {});
  // 0.81 : les documents partent en plusieurs parties (une par document, une pour les images) : on regarde tout ce qui est parti
  const parts = envois.slice(nAv); const b = parts.length ? { system: parts[0].system, messages: [{ content: parts.map((x) => contenu(x)).join('\n') }] } : null;
  const nbImg = parts.reduce((s0, x) => s0 + images(x), 0);
  ok('… parti : protocole, texte, FT cochée, consigne, photo en image, inventaire et plan actuel — jamais les noms des cuves', !!b && /PROTOCOLE FICTIF/.test(contenu(b)) && /CONSIGNES FICTIVES/.test(contenu(b)) && /FICHE TECHNIQUE FICTIVE/.test(contenu(b)) && /consigne fictive/.test(contenu(b)) && contenu(b).includes(ph0) && /Plan actuel/.test(contenu(b)) && nbImg === 1 && parts.length === 4 && nomsCuves.every((n) => !contenu(b).includes(`| ${n} |`)));
  ok('Revue : 4 lignes (une refusée non cochable), ligne déjà au plan signalée et décochée, nouvelles lignes cochées ; rien enregistré', (await page.locator('[data-plan-ia-ligne]').count()) === 4 && (await page.locator('[data-plan-ia-ligne="3"] input[type=checkbox]').isDisabled()) && (await page.locator('[data-plan-ia-doublon="1"]').count()) === 1 && !(await page.locator('[data-plan-ia-ligne="1"] input[type=checkbox]').isChecked()) && (await page.locator('[data-plan-ia-ligne="0"] input[type=checkbox]').isChecked()) && (await db()).planNettoyage.length === n0);
  ok('… produit et local à créer proposés (cochés), remarques de l’IA, document source de chaque ligne', (await page.locator('[data-plan-ia-produit="N1"] input[type=checkbox]').isChecked()) && (await page.locator('[data-plan-ia-local="L1"] input[type=checkbox]').isChecked()) && /haute pression/.test(await txt(page.locator('[data-plan-ia-remarques]'))) && /protocole-nettoyage-fictif\.docx/.test(await txt(page.locator('[data-plan-ia-ligne="0"]'))));
  await page.locator('[data-plan-ia-local="L1"] input[type=checkbox]').uncheck(); await page.waitForTimeout(200);
  ok('Local décoché : la ligne qui ne vise que lui est signalée', (await page.locator('[data-plan-ia-orpheline="2"]').count()) === 1);
  await page.locator('[data-plan-ia-local="L1"] input[type=checkbox]').check(); await page.waitForTimeout(200);
  ok('… recoché : signalement retiré', (await page.locator('[data-plan-ia-orpheline]').count()) === 0);
  await page.screenshot({ path: `${SC}/shots/t129-revue.png` });
  await page.locator('[data-plan-ia-ajouter]').click(); await page.waitForTimeout(600);
  const d1 = await db(); const nouv = d1.planNettoyage.filter((x) => x.ia && x.ia.usage === 'planNettoyageDocs'); const pc = d1.produitsHygiene.find((x) => x.nom === 'Désinfectant PX fictif'); const lc = d1.lists.locaux.find((l) => l.label === 'Bacs de réception (fictifs)');
  ok('Ajouté au plan : 2 lignes « à vérifier » avec leur trace et leur document source, produit et local créés et reliés', d1.planNettoyage.length === n0 + 2 && nouv.length === 2 && nouv.every((x) => x.aVerifier && x.source) && d1.produitsHygiene.length === nh0 + 1 && pc && pc.aVerifier && d1.lists.locaux.length === nl0 + 1 && nouv.some((x) => x.produits.some((y) => y.produitId === pc.id)) && nouv.some((x) => (x.cible.ids || []).includes(lc.id)), [d1.planNettoyage.length - n0, nouv.length]);
  ok('… lignes affichées dans le plan avec « D’après : » et « proposé par l’IA, à vérifier »', nouv.every((x) => true) && (await page.locator(`[data-plan-source="${nouv[0].id}"]`).count()) === 1 && (await page.locator(`[data-plan-a-verifier="${nouv[0].id}"]`).count()) === 1);
  // produit créé : fiche « à vérifier », puis vérifié
  await page.locator('main [role=tab]', { hasText: 'Produits d’hygiène' }).first().click(); await page.waitForTimeout(300);
  await page.locator('tr', { hasText: 'Désinfectant PX fictif' }).first().click(); await page.waitForTimeout(400);
  ok('Fiche du produit créé : « proposé par l’IA, à vérifier » et « ✓ Vérifié »', (await page.locator(`[data-hyg-a-verifier="${pc.id}"]`).count()) === 1);
  await page.locator(`[data-hyg-verifie="${pc.id}"]`).click(); await page.waitForTimeout(300);
  const pc2 = (await db()).produitsHygiene.find((x) => x.id === pc.id);
  ok('… vérifié : mention retirée, trace gardée', !pc2.aVerifier && pc2.ia && (await page.locator(`[data-hyg-a-verifier="${pc.id}"]`).count()) === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // nouvel envoi : aperçu redemandé ; « Annuler » n'envoie rien
  await allerPlan(page); await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(300);
  await page.locator('[data-plan-ia-fichier]').setInputFiles([TXT]); await page.waitForTimeout(600);
  const nE = envois.length; await page.locator('[data-ia-bouton="planNettoyageDocs"]').click(); await page.waitForTimeout(400);
  ok('Nouvel envoi : aperçu redemandé (chaque fois)', (await page.locator('[data-ia-apercu="planNettoyageDocs"]').count()) === 1);
  await page.locator('.overlay').last().getByRole('button', { name: 'Annuler' }).click(); await page.waitForTimeout(300);
  ok('… « Annuler » : rien n’est parti, la fenêtre reste sur les documents', envois.length === nE && (await page.locator('[data-plan-ia-saisie]').count()) === 1);
  // proposition générique depuis la même fenêtre : même revue
  await page.locator('[data-ia-bouton="planNettoyage"]').click(); await page.waitForSelector('[data-plan-ia-ligne]', { timeout: 8000 }).catch(() => {});
  ok('« Proposer sans document » : même revue, lignes déjà ajoutées signalées « déjà dans le plan »', (await page.locator('[data-plan-ia-ligne]').count()) >= 1 && (await page.locator('[data-plan-ia-doublon="0"]').count()) === 1);
  await page.locator('[data-plan-ia-retour]').click(); await page.waitForTimeout(300);
  ok('« ← Documents » : retour à la fenêtre des documents, documents gardés le temps de la demande', (await page.locator('[data-plan-ia-saisie]').count()) === 1 && (await page.locator('[data-plan-ia-doc="ok"]').count()) === 1);
  ok('aucune erreur de page', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- anglais
{
  const { browser, page, errors } = await open({ init: init('en'), routes, viewport: { width: 1360, height: 900 } });
  await allerPlan(page); await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(500);
  const t = await txt(page.locator('.overlay').last());
  ok('Anglais : fenêtre traduite (titre, documents, consigne, propositions), aucun texte français resté', /Propose a cleaning plan/.test(t) && /Instruction \(optional\)/i.test(t) && /Propose from your documents/.test(t) && /Propose without a document/.test(t) && !/Proposer|Consigne|vos documents|glissez/.test(t), t.slice(0, 600));
  ok('aucune erreur de page (anglais)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- téléphone
{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 390, height: 844 }, mobile: true });
  await allerPlan(page); await page.locator('[data-plan-plus]').click(); await page.waitForTimeout(200); await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(500); // 0.79.0-alpha.1 : dans « ⋯ » au téléphone
  ok('Téléphone : fenêtre des documents sans page plus large que l’écran', (await page.locator('[data-plan-ia-saisie]').count()) === 1 && (await largeur(page)) <= 392);
  await page.screenshot({ path: `${SC}/shots/t129-telephone.png` });
  ok('aucune erreur de page (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S) (t129)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t129)');
process.exitCode = ko ? 1 : 0;
