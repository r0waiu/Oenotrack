// Contrôle du jeu d'exemple enrichi (src/35b-exemple.js, « maison à deux vignobles ») — node tools/verifier-exemple.cjs
// 1. sampleDb() est le même avec et sans le fichier ; 2. exempleDb() se construit, se normalise (deux fois : même base) et rend le même
// JSON à chaque appel, quelle que soit l'heure de l'appareil ; 3. tout l'exemple d'origine s'y retrouve à l'identique (opérations, lots,
// contenants, volumes des cuves non touchées) ; 4. rejeu complet : aucune opération illisible, avertissements et dépassements ajoutés ;
// 5. nombre d'éléments par collection ; 6. lectures du moteur sans plantage (DRM, « Ma journée », plans, rapports…) ; 7. contrôle du moteur.
// Sortie : code 0 si tout passe, 1 sinon.
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const RAC = path.join(__dirname, '..'); const dir = path.join(RAC, 'src'); const FICHIER = '35b-exemple.js';
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
function charger(sans) {
  const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f) && f !== sans).sort();
  const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
  const noms = new Set(); const re = /^(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm; let m; while ((m = re.exec(src))) noms.add(m[1] || m[2]);
  return new Function('React', `${src}\n;const __e = {};\n${[...noms].map((n) => `try { __e.${n} = ${n}; } catch (e) { /* hors de portée */ }`).join('\n')}\nreturn __e;`)({});
}
const C = (x) => JSON.parse(JSON.stringify(x)); const J = (x) => JSON.stringify(x);
let echecs = 0; const t = (nom, ok, detail) => { if (!ok) echecs += 1; console.log(`${ok ? '✓' : '✗'} ${nom}${detail ? ` — ${detail}` : ''}`); };
// chemins qui diffèrent entre deux objets (tableaux comparés rang par rang)
function ecarts(a, b, p, out) {
  out = out || []; if (out.length > 400 || a === b) return out;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object' || Array.isArray(a) !== Array.isArray(b)) { out.push(p); return out; }
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => ecarts(a[k], b[k], `${p}.${k}`, out)); return out;
}
const plat = (W) => Object.keys(W || {}).flatMap((k) => (Array.isArray(W[k]) ? W[k] : [W[k]]).map((w) => ({ opId: k, w })));

const L0 = charger(FICHIER); const L = charger();
// le jour d'origine de l'exemple (emptyDb) dépend de la date de l'appareil : les deux moteurs sont lus dans la même seconde
const s0 = L0.sampleDb(); const s = L.sampleDb();
console.log(`Œnotrack ${L.APP_VERSION} — jeu d'exemple enrichi (${FICHIER})\n`);

/* 1. l'exemple d'origine ne change pas */
t('1. sampleDb() : même base avec et sans le fichier', J(s0) === J(s), `${J(s).length} caractères`);
t('1. exempleDb et exempleEnrichir sont des fonctions du moteur', typeof L.exempleDb === 'function' && typeof L.exempleEnrichir === 'function');

/* 2. construction, normalisation, déterminisme */
let brut = null; let d = null;
try { brut = L.exempleDb(); d = L.normalizeDb(C(brut)); L.syncConfig(d); t('2. exempleDb() se construit, normalizeDb et syncConfig passent', true); } catch (e) { t('2. exempleDb() se construit, normalizeDb et syncConfig passent', false, e.message); console.log(String(e.stack).split('\n').slice(1, 5).join('\n')); process.exit(1); }
t('2. normalisation idempotente', J(L.normalizeDb(C(d))) === J(d));
t('2. deux appels de exempleDb() : même JSON', J(L.exempleDb()) === J(brut));
t('2. la base reçue par exempleEnrichir est celle qui est rendue (enrichie sur place)', (() => { const b = L.sampleDb0(); const r = L.exempleEnrichir(b); return r === b && J(b) === J(brut); })());
{ // horloge de l'appareil décalée de 400 jours : seuls les champs déjà datés du jour dans l'exemple d'origine peuvent changer
  const D = Date; const DEC = 400 * 864e5 + 3723456;
  global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(D.now() + DEC); } static now() { return D.now() + DEC; } };
  let b2; let s2; try { b2 = L.exempleDb(); s2 = L.sampleDb(); } finally { global.Date = D; }
  const dejaLa = new Set(ecarts(C(s), C(s2), '')); const propres = ecarts(C(brut), C(b2), '').filter((x) => !dejaLa.has(x));
  t('2. même jeu quelle que soit la date de l’appareil (hors champs datés du jour dans l’exemple d’origine)', propres.length === 0, propres.length ? propres.slice(0, 12).join(' ') : `${dejaLa.size} champ(s) daté(s) du jour dans l’exemple d’origine`);
}

/* 3. l'exemple d'origine se retrouve à l'identique */
const n0 = L.normalizeDb(C(s)); L.syncConfig(n0); const R0 = L.replay(n0);
const parId = (X) => new Map((X || []).map((x) => [x.id, x]));
const memes = (k, base, enrichie) => { const M = parId(enrichie[k]); const diff = (base[k] || []).filter((x) => J(M.get(x.id)) !== J(x)); return { ok: !diff.length, detail: `${(base[k] || []).length} d’origine, ${(enrichie[k] || []).length} dans le jeu enrichi${diff.length ? ` ; différents : ${diff.slice(0, 6).map((x) => x.id).join(', ')}` : ''}` }; };
{ const r = memes('ops', s, brut); t('3. opérations de sampleDb() à l’identique dans exempleDb()', r.ok, r.detail); }
{ const r = memes('ops', n0, d); t('3. de même après normalisation', r.ok, r.detail); }
t('3. les opérations d’origine gardent leur rang (elles précèdent les nouvelles)', J(brut.ops.slice(0, s.ops.length).map((o) => o.id)) === J(s.ops.map((o) => o.id)));
['contenants', 'lotsFinis', 'arrivages', 'produits', 'fournisseurs', 'analyses', 'hygiene', 'maintenance', 'operateurs', 'campagnes', 'produitsHygiene', 'planNettoyage', 'planMaintenance'].forEach((k) => { const r = memes(k, s, brut); t(`3. ${k} d’origine à l’identique`, r.ok, r.detail); });
{ // lots : seuls les champs ajoutés par le jeu enrichi peuvent s'ajouter (label visé) ; parcelles : appellation ajoutée
  const sansAjouts = (x, cles) => { const y = { ...x }; cles.forEach((c) => delete y[c]); return y; };
  const M = parId(brut.lots); const dl = s.lots.filter((x) => J(sansAjouts(M.get(x.id) || {}, ['labelsVises'])) !== J(x)); t('3. lots d’origine à l’identique (hors label visé ajouté)', !dl.length, `${s.lots.length} d’origine, ${brut.lots.length} dans le jeu enrichi${dl.length ? ` ; différents : ${dl.map((x) => x.code).join(', ')}` : ''}`);
  const P = parId(brut.parcelles); const dp = s.parcelles.filter((x) => J(sansAjouts(P.get(x.id) || {}, ['appellationId', 'niveau', 'faireValoir', 'bailleur', 'partage', 'feuille'])) !== J(x)); t('3. parcelles d’origine à l’identique (hors appellation et faire-valoir ajoutés)', !dp.length, `${s.parcelles.length} d’origine, ${brut.parcelles.length} dans le jeu enrichi`);
  const A = parId(brut.apporteurs); const da = s.apporteurs.filter((x) => J(sansAjouts(A.get(x.id) || {}, ['titre', 'associe'])) !== J(x)); t('3. partenaires d’origine à l’identique (hors coordonnées des titres de mouvement et fiche associé ajoutées)', !da.length, `${s.apporteurs.length} d’origine, ${brut.apporteurs.length} dans le jeu enrichi`);
  const cleR = (r) => `${r.produitId}|${r.qualifId}`; const Rg = new Map(brut.regles.map((r) => [cleR(r), r])); t('3. règles des produits d’origine à l’identique', s.regles.every((r) => J(Rg.get(cleR(r))) === J(r)), `${s.regles.length} d’origine, ${brut.regles.length} dans le jeu enrichi`);
  const Cr = parId(brut.crus); const dc = s.crus.filter((x) => { const y = Cr.get(x.id); return !y || y.nom !== x.nom || y.echelle !== x.echelle || !!y.masque !== !!x.masque; }); t('3. crus d’origine gardés (nom, classement, affichage)', !dc.length, `${s.crus.length} d’origine, ${brut.crus.length} dans le jeu enrichi (${brut.crus.filter((c) => c.aire).length} communes ajoutées par les aires des appellations)`);
}
const R = L.replay(d);
{ // volumes rejoués : les cuves d'origine que le jeu enrichi ne touche pas ont le même contenu, lot par lot
  const touches = new Set(); const nvOps = d.ops.filter((o) => !s.ops.some((x) => x.id === o.id)); const cont = (pid) => ((R.pinfo || {})[pid] || (R.portions || {})[pid] || {}).contenantId;
  nvOps.forEach((o) => { [o.contenantId, o.destId, cont(o.portionId), cont(o.sourcePortionId), ...(o.sources || []).map((x) => cont(x.portionId)), ...(o.fractions || []).map((f) => f.contenantId)].filter(Boolean).forEach((c) => touches.add(c)); });
  const contenu = (RR, cid) => J(Object.values(RR.portions).filter((p) => p.contenantId === cid && p.vol > 0.01).map((p) => [p.lotId, Math.round(p.vol * 100) / 100]).sort());
  const diff = s.contenants.filter((c) => !touches.has(c.id) && contenu(R0, c.id) !== contenu(R, c.id));
  t('3. mêmes volumes rejoués dans les cuves d’origine non touchées', !diff.length, `${s.contenants.length - [...touches].filter((c) => s.contenants.some((x) => x.id === c)).length} cuves non touchées sur ${s.contenants.length} ; touchées : ${s.contenants.filter((c) => touches.has(c.id)).map((c) => c.nom).join(', ') || 'aucune'}${diff.length ? ` ; DIFFÉRENTES : ${diff.map((c) => c.nom).join(', ')}` : ''}`);
  const fl = (RR) => J(Object.keys(RR.tir || {}).filter((k) => s.lots.some((l) => l.id === k)).map((k) => [k, RR.tir[k].mis]).sort()); t('3. flacons tirés des lots d’origine inchangés', fl(R0) === fl(R));
}

/* 4. rejeu complet */
t('4. rejeu complet : aucune opération illisible', !(R.illisibles || []).length, J(R.illisibles || []));
{ // les avertissements d'origine qui citent la revendication bio changent de libellé (code d'agrément saisi) : comparés hors ce libellé
  const q = (d.lists.qualifs || []).find((x) => x.id === 'bio') || {}; const neutre = (x) => (q.codeAgrement ? J(x).split(q.codeAgrement).join(q.label || 'BIO') : J(x));
  const W0 = new Set(plat(R0.warn).map(J)); const W = plat(R.warn); const nv = W.filter((w) => !W0.has(neutre(w)));
  t('4. avertissements du rejeu : aucun nouveau', !nv.length, `${W0.size} dans l’exemple d’origine, ${W.length} dans le jeu enrichi${W.some((w) => !W0.has(J(w))) && !nv.length ? ` (${W.filter((w) => !W0.has(J(w))).length} reformulé(s) : « BIO » y devient « ${q.codeAgrement} »)` : ''}`);
  nv.forEach((w) => { const o = d.ops.find((x) => x.id === w.opId); console.log(`     ${o ? `${o.date} ${o.type}${o.sousType ? `/${o.sousType}` : ''} ${o.id}` : w.opId} : ${J(w.w).slice(0, 300)}`); });
  const D0 = new Set(plat(R0.depass).map(J)); const dn = plat(R.depass).filter((x) => !D0.has(J(x)));
  t('4. dépassements (dose, cumul, SO₂, produit non autorisé) : aucun nouveau', !dn.length, `${D0.size} dans l’exemple d’origine`); dn.forEach((x) => console.log(`     ${J(x).slice(0, 300)}`));
  t('4. capacités dépassées : aucune nouvelle', J(Object.keys(R.capOver || {}).sort()) === J(Object.keys(R0.capOver || {}).sort()), J(Object.keys(R.capOver || {}).map((id) => (d.contenants.find((c) => c.id === id) || {}).nom)));
  const sansQui = d.ops.filter((o) => !s.ops.some((x) => x.id === o.id) && !(o.operateurs || []).length && !o.lie && !o.cuveAuto && !['recalage_encuvage', 'ajout_mutage'].includes(o.sousType));
  t('4. chaque nouvelle opération saisie a son opérateur', !sansQui.length, sansQui.slice(0, 8).map((o) => `${o.date} ${o.type}/${o.sousType || ''}`).join(' ; '));
  const dates = d.ops.filter((o) => !s.ops.some((x) => x.id === o.id)).map((o) => o.date).sort(); t('4. nouvelles opérations entre le 01/08/2026 et le 15/12/2026', dates[0] >= '2026-08-01' && dates[dates.length - 1] <= '2026-12-15', `${dates.length} opérations, du ${dates[0]} au ${dates[dates.length - 1]}`);
}

/* 5. nombre d'éléments par collection */
console.log('\n5. Éléments par collection (exemple d’origine → jeu enrichi)');
{ const cles = [...new Set([...Object.keys(n0), ...Object.keys(d)])].filter((k) => Array.isArray(d[k]) || Array.isArray(n0[k]));
  const lignes = cles.map((k) => [k, (n0[k] || []).length, (d[k] || []).length]).filter((x) => x[1] || x[2]);
  lignes.forEach(([k, a, b]) => console.log(`   ${k.padEnd(26)} ${String(a).padStart(5)} → ${String(b).padStart(5)}${b > a ? `   (+${b - a})` : ''}`));
  const som = (k, f) => (d[k] || []).reduce((n, x) => n + (f(x) || 0), 0);
  console.log(`   ${'zones du plan'.padEnd(26)} ${String(n0.sites.reduce((n, x) => n + (x.zones || []).length, 0)).padStart(5)} → ${String(d.sites.reduce((n, x) => n + (x.zones || []).length, 0)).padStart(5)}`);
  console.log(`   ${'cuvées prévues'.padEnd(26)} ${String(0).padStart(5)} → ${String(som('chantiersTirage', (c) => (c.cuvees || []).length)).padStart(5)}`);
  console.log(`   ${'fiches de dégustation'.padEnd(26)} ${String(0).padStart(5)} → ${String(som('degustations', (g) => (g.evaluations || []).length)).padStart(5)}`);
  console.log(`   ${'appellations'.padEnd(26)} ${String((n0.lists.appellations || []).length).padStart(5)} → ${String((d.lists.appellations || []).length).padStart(5)}`);
  console.log(`   ${'cépages'.padEnd(26)} ${String((n0.lists.cepages || []).length).padStart(5)} → ${String((d.lists.cepages || []).length).padStart(5)}`);
  console.log(`   ${'équipements'.padEnd(26)} ${String((n0.lists.equipements || []).length).padStart(5)} → ${String((d.lists.equipements || []).length).padStart(5)}`);
  const parType = {}; d.ops.filter((o) => !s.ops.some((x) => x.id === o.id)).forEach((o) => { const k = o.sousType ? `${o.type}/${o.sousType}` : o.type; parType[k] = (parType[k] || 0) + 1; });
  console.log(`   nouvelles opérations par nature : ${Object.keys(parType).sort().map((k) => `${k} ${parType[k]}`).join(' · ')}`);
}

/* 6. lectures du moteur : rien ne plante sur le jeu enrichi */
console.log('');
{ const lire = (nom, fn) => { try { const r = fn(); t(`6. ${nom}`, true, r == null ? '' : String(r)); } catch (e) { t(`6. ${nom}`, false, e.message); } };
  const JOUR = '2026-12-15';
  lire('état rejoué à chaque fin de mois', () => ['2026-08-31', '2026-09-30', '2026-10-31', '2026-11-30', JOUR].map((x) => Math.round(L.replay(d, x).totalVol)).join(' · ') + ' L en cuve');
  lire('composition, appellations et conformité de chaque lot', () => { let n = 0; d.lots.forEach((l) => { L.composition(d, R, l.id); L.lotAppellations(d, R, l.id); L.lotConformite(d, R, l.id); n += 1; }); return `${n} lots, ${L.lotsNonConformes(d, R).length} non conforme(s) (${L.lotsNonConformes(n0, R0).length} dans l’exemple d’origine)`; });
  lire('DRM de chaque mois de la campagne', () => ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map((m) => { const x = L.drmCalcul(d, `M:${m}`); if (!x) throw new Error(`DRM ${m} absente`); const act = x.lignes.filter((l) => l.actif); const x0 = L.drmCalcul(n0, `M:${m}`); const ec = (y) => Math.round(Math.max(0, ...y.lignes.map((l) => Math.abs(l.ecart || 0))) * 100) / 100;
    return `${m.slice(5)} : ${act.length} produit(s), écart ${ec(x)} L (origine ${ec(x0)} L)${act.some((l) => l.negatif) ? ' (stock NÉGATIF)' : ''}${x.nonRattache > 0.5 ? ` (non rattaché ${Math.round(x.nonRattache)} L)` : ''}`; }).join(' · '));
  lire('« Ma journée »', () => { const x = L.maJournee(d, L.getR(d), { aujourdhui: JOUR, voir: () => true }); return `${x.n} ligne(s) : ${x.sections.map((sx) => `${sx.id} ${sx.n}`).join(', ')}`; });
  lire('tâches du plan de nettoyage et de maintenance', () => `${L.planTaches(d, JOUR).length} tâche(s), ${L.equipAlertes(d, JOUR).length} alerte(s) de matériel`);
  lire('tableau des fermentations et pastilles de suivi', () => `${L.fermTableau(d, L.replay(d), JOUR).n} cuve(s) en fermentation ; ${L.SUIVI_THEMES.map((th) => (typeof th === 'string' ? th : th.id || th[0])).map((th) => Object.keys(L.cuverieSuivi(d, L.replay(d), th, JOUR).par || {}).length).join('/')} pastilles`);
  lire('vendanges rouges, tries, cuves closes, mises', () => { const enc = d.ops.filter((o) => o.sousType === 'encuvage').map((o) => L.rougeBilan(d, R, o.id)); const tr = L.triesBilan(d, d.campagnes.find((c) => c.id === '2026-2027'));
    return `${enc.map((b) => `encuvage ${b.kg} kg → ${b.totalL} L (rendement réel ${b.rendementReel} L/100 kg)`).join(', ')} ; ${tr.map((x) => `${x.parcelle} : ${x.tries.length} trie(s)`).join(', ')} ; ${L.cuvesCloses(d, R).length} cuve(s) close(s) ; ${L.misesListe(d).length} mise(s)`; });
  lire('flacons : emplacements, inventaire, lots finis', () => `${Object.keys(L.emplacementsOccupation(d, R).par).length} emplacement(s) occupé(s), ${L.btInventaireLignes(d, R).length} ligne(s) d’inventaire, ${d.lotsFinis.map((f) => L.finiStock(d, f.id)).reduce((a, b) => a + b, 0)} flacons finis non habillés`);
  lire('dégustations et projets d’assemblage', () => `${d.degustations.map((g) => (L.degResultats(d, g).echantillons || []).length).join('+')} échantillon(s) ; ${d.assemblagesFictifs.map((f) => `${f.numero} ${f.statut} ${Math.round(L.fictifCalcul(d, R, f).realisableL)} L`).join(', ')}`);
  lire('titres de mouvement : points à corriger et fichier', () => d.titresMouvement.map((x) => `${x.numero} ${x.statut} (${L.tmVerifier(d, x, '2026-12-15T09:00:00Z').filter((p) => p.grave).length} point(s) bloquant(s))`).join(', '));
  lire('rapport de traçabilité de chaque modèle prêt', () => L.RT_MODELES.map((m) => { const r = L.rtConstruire(d, R, { type: 'lots', ids: [d.lots.find((l) => l.code === 'SC25-M1').id] }, m, {}); if (!r.ok) throw new Error(r.msg); return `${m.id} ${r.blocs.length}`; }).join(', ') + ' bloc(s)');
  lire('rapport préparé pour l’audit', () => { const a = d.audits[0]; const x = a.rapports[0]; const r = L.rtConstruire(d, R, x.depart, x.modele, {}); if (!r.ok) throw new Error(r.msg); return `${r.titre} : ${r.blocs.length} blocs, ${a.demandes.length} demande(s)`; });
  lire('bilan des liqueurs, déclaration préalable du chantier', () => `${Object.keys(L.liqBilan(d, d.campagnes[1]).types).length} type(s) de liqueur ; ${L.declPrealableCuvees(d, R, d.chantiersTirage[0].id).lignes.length} cuvée(s) prévue(s)`);
  lire('plans de vinification : alertes et préremplissage', () => d.plansVinif.map((p) => `${p.nom} : ${Object.keys(L.planVinifAlertes(d, p) || {}).length} alerte(s)`).join(' ; '));
  // 0.137.0-alpha.1 : contrats d'achat, comptes des partenaires, déclaration de récolte, Crémant de Loire, documents joints fictifs
  lire('contrats d’achat et coopérative', () => { const S = L.caSuivi(d, 2026); if (S.lignes.some((l) => l.etat !== 'atteint')) throw new Error('engagement non atteint'); return `${S.lignes.length} contrat(s) atteint(s), ${S.hors.length} livraison(s) hors contrat, ${L.caAssocies(d).length} associé(s)`; });
  lire('comptes des partenaires', () => { const c = L.pcControle(d, R, '2026-12-15'); if (c.ecarts.length || c.couverture.length) throw new Error('écart avec la cave'); return `${d.comptesMouvements.length} mouvement(s), ${d.comptesAttributions.length} lot(s) attribué(s)`; });
  lire('déclaration de récolte 2026, eDR, relevés', () => { const x = d.declarationsRecolte[0]; const cols = L.drColonnes(d, R, x); const e = L.edrDeclaration(d, R, x); const rel = L.drReleveVendeurs(d, R, 2026); if (!e || !rel.length) throw new Error('eDR ou relevés vides'); return `${cols.length} produit(s), eDR ${e.totaux.kg} kg, ${rel.length} vendeur(s)`; });
  lire('Crémant de Loire et liqueur de chaptalisation', () => { const p = Object.values(R.preps).find((x) => x.ptype === 'liqueur_chaptal'); const l = d.lots.find((x) => x.code === 'PCL26-01-C'); const a = L.lotAppellations(d, R, l.id).map((x) => x.label || x.id).join(', '); if (!p || !/Crémant de Loire/.test(a)) throw new Error('crémant'); return `liqueur ${p.code} (${L.fmt(p.remaining, 1)} L restants), lot ${l.code} : ${a}`; });
  lire('documents joints fictifs', () => { const D = d.docs.filter((x) => /^docex-/.test(x.id)); D.forEach((x) => { const o = Buffer.from(L.exempleDocOctets(x.id)).toString('latin1'); if (!o.startsWith('%PDF-1.4') || !o.trimEnd().endsWith('%%EOF') || o.length !== x.taille || !x.cible || !x.cible.id) throw new Error(x.id); }); return `${D.length} PDF fictif(s)`; });
  lire('jeu marqué comme exemple, appareil vierge', () => `meta.exemple = ${d.meta.exemple}, baseVierge = ${L.baseVierge(d)}`);
}

/* 7. contrôle du moteur */
console.log('');
try { const out = execFileSync(process.execPath, [path.join(__dirname, 'verifier-moteur.cjs')], { cwd: RAC, encoding: 'utf8' }); t('7. node tools/verifier-moteur.cjs', /aucun problème/i.test(out), out.trim().split('\n').slice(-2).join(' | ')); } catch (e) { t('7. node tools/verifier-moteur.cjs', false, String((e.stdout || '') + (e.stderr || e.message)).trim().split('\n').slice(-6).join(' | ')); }

console.log(`\n${echecs ? `✗ ${echecs} contrôle(s) en échec` : '✓ Jeu d’exemple enrichi : tous les contrôles passent'}`);
process.exit(echecs ? 1 : 0);
