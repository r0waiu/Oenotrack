/* ============ CODIFICATION DES LOTS — PROPOSITIONS, ASSISTANT IA AVEC DOCUMENTS (0.60.0-alpha.1, choix validés ; 0.66.0-alpha.2 : chaînes types retirées) ============
   - 0.66.0-alpha.2 (demande de l'exploitation) : chaînes types « négoce » et « maison » (0.60.0-alpha.1) retirées, avec
     leurs modèles par stade (0.61.0-alpha.3) ; restent les modèles simples et les modèles de l'exploitation (16ue). Tables d'exemple
     liées aux listes (cépages, fractions, revendications, mention de dosage) toujours résolues sur la base (codifTableModeleResoudre).
   - Propositions (format commun aux modèles de l'exploitation et à l'IA) : { propositions: [{ stade, briques (tables : '@code' à créer ou identifiant
     existant), note, source }], tables: [{ cle, nom, source, lignes }] } ; codifPropositionsSimuler (tables créées sur une copie, pour
     l'aperçu et le contrôle), codifPropositionsAppliquer (tout ou rien : tables créées ou reprises par leur nom, une version datée par
     stade, trace `ia` ou `modele`) — revue stade par stade dans l'interface (choix validé).
   - Assistant IA (usage `codificationDocs`, niveau 2, aperçu et accord **à chaque envoi** : `chaqueFois`) : description globale ou d'un
     stade, documents joints (procédures) lus sur l'appareil et **jamais gardés** (choix validé « le temps de la demande ») ;
     iaCodifGlobalPrompt / iaCodifGlobalLire (briques contrôlées, « Selon… » compris, tables proposées N1…, tables existantes T1…).
   - Lecture des documents : .docx et .odt (archive zip lue sans bibliothèque, DecompressionStream), texte ; document protégé par un mot
     de passe ou .doc ancien refusé avec un message ; PDF lu par l'interface (pdf.js). */

/* ---------- tables d'exemple liées aux listes ---------- */
// lignes d'une table d'exemple : t.par = { identifiant | libellé | « libellé+libellé » : code } (combinaisons pour cépages, fractions)
function codifTableModeleResoudre(db, t) {
  const src = t.source || 'libre';
  if (src === 'libre' || src === 'date' || !t.par) return { nom: t.nom, source: src, lignes: (t.lignes || []).map((l) => ({ ...l })) };
  const E = codifElementsListe(db, src); const idDe = (k) => { const s = norm(String(k)).trim(); const e = E.find((x) => norm(x.cle) === s || norm(x.libelle).trim() === s); return e ? e.cle : ''; };
  const lignes = []; const vus = new Set();
  Object.keys(t.par).forEach((k) => {
    const ids = String(k).split('+').map(idDe); if (ids.some((x) => !x)) return; const cle = ids.length > 1 ? codifCleEnsemble(ids) : ids[0]; if (vus.has(cle)) return; vus.add(cle);
    lignes.push({ cle, libelle: ids.map((id) => (E.find((x) => x.cle === id) || {}).libelle || id).join(' + '), code: String(t.par[k]) });
  });
  return { nom: t.nom, source: src, lignes };
}

/* ---------- propositions : simulation, contrôle, application ---------- */
const codifRefTable = (x) => typeof x === 'string' && x.startsWith('@');
// tables référencées par des briques ('@code')
const codifPropTablesUtilisees = (briques) => uniq(codifBriquesAplat(briques).flatMap((b) => [b.tableId, b.si && String(b.si.variable || '').startsWith('choix:') ? b.si.variable.slice(6) : '']).filter(codifRefTable).map((x) => x.slice(1)));
// briques avec les références '@code' remplacées par les identifiants
const codifPropBriques = (briques, ren) => codifBriquesMap(clone(briques), (b) => ({ ...b, ...(codifRefTable(b.tableId) ? { tableId: ren[b.tableId.slice(1)] || b.tableId } : {}),
  ...(b.si && String(b.si.variable || '').startsWith('choix:@') ? { si: { ...b.si, variable: `choix:${ren[b.si.variable.slice(7)] || b.si.variable.slice(6)}` } } : {}) }));
// tables proposées créées sur la base donnée (reprises par leur nom si elles existent) → { ren: { code: id }, creees: [noms] }
function codifPropTablesCreer(db, tables, cles, opts) {
  const ren = {}; const creees = [];
  for (const t of (tables || []).filter((x) => x && (!cles || cles.includes(x.cle)))) {
    const ex = codifTables(db).find((y) => norm(y.nom).trim() === norm(t.nom || '').trim());
    if (ex) { ren[t.cle] = ex.id; continue; }
    const r = codifTableSet(db, { nom: t.nom, source: t.source || 'libre', lignes: (t.lignes || []).map((l) => ({ ...l })) }, opts || {}); if (!r.ok) return fail(`Table « ${t.nom} » : ${r.msg}`);
    ren[t.cle] = r.id; creees.push(t.nom);
  }
  return okr({ ren, creees });
}
// copie légère de la base où les tables proposées existent (aperçu, contrôle) → { db, ren }
function codifPropositionsSimuler(db, tables) {
  const s = { ...db, meta: { ...(db.meta || {}) }, codifTables: clone(codifTables(db)), codifRegles: clone(db.codifRegles || []) };
  const r = codifPropTablesCreer(s, tables, null, {}); return { db: s, ren: r.ok ? r.ren : {}, ok: r.ok, msg: r.msg };
}
function codifPropositionControle(db, prop, tables) {
  if (!codifStadeDef(prop && prop.stade)) return fail('Stade inconnu.');
  const S = codifPropositionsSimuler(db, tables); if (!S.ok) return fail(S.msg);
  const manque = codifPropTablesUtilisees(prop.briques).filter((c) => !S.ren[c]); if (manque.length) return fail(`Table proposée introuvable (${manque.join(', ')}).`);
  return codifValider(S.db, prop.stade, codifPropBriques(prop.briques, S.ren));
}
// enregistre les propositions acceptées (tout ou rien) : tables utilisées créées ou reprises, une version datée par stade
function codifPropositionsAppliquer(db, o) {
  const P = ((o && o.propositions) || []).filter(Boolean); if (!P.length) return fail('Aucune règle acceptée.');
  const des = (o && o.des) || todayISO(); if (!isoValide(des)) return fail('Date d’effet invalide.');
  if (new Set(P.map((p) => p.stade)).size !== P.length) return fail('Deux règles proposées pour le même stade : n’en gardez qu’une.');
  const x = clone({ meta: db.meta, codifTables: db.codifTables || [], codifRegles: db.codifRegles || [] }); const w = { ...db, ...x };
  const cles = uniq(P.flatMap((p) => codifPropTablesUtilisees(p.briques)));
  const T = codifPropTablesCreer(w, o.tables, cles, { par: o.par }); if (!T.ok) return T;
  const manque = cles.filter((c) => !T.ren[c]); if (manque.length) return fail(`Table proposée introuvable (${manque.join(', ')}).`);
  for (const p of P) {
    const st = codifStadeDef(p.stade); if (!st) return fail(`Stade inconnu (${p.stade}).`);
    const r = codifVersionSet(w, p.stade, { des, briques: codifPropBriques(p.briques, T.ren), note: String(p.note || (o && o.note) || '').slice(0, 300), ...(o.ia ? { ia: o.ia } : {}), ...(o.modele ? { modele: o.modele } : {}) }, { par: o.par });
    if (!r.ok) return fail(`${st.label} : ${r.msg}`);
  }
  db.meta = w.meta; db.codifTables = w.codifTables; db.codifRegles = w.codifRegles;
  return okr({ regles: P.length, tables: T.creees });
}

/* ---------- lecture des documents joints (.docx, .odt, texte) ---------- */
const DOC_IA_MAX = 30 * 1024 * 1024; // taille d'un document décompressé
const DOC_IA_TEXTE_MAX = 20000; // caractères envoyés par document
const DOC_IA_TOTAL_MAX = 60000; // caractères envoyés en tout
function docTypeOctets(u8) {
  const b = u8 || new Uint8Array(0);
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return 'zip';
  if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return 'cfb'; // Word protégé par mot de passe, ou .doc ancien
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';
  return 'texte';
}
// entrées du répertoire central d'une archive zip
function docZipEntrees(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i -= 1) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) return [];
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const out = [];
  for (let k = 0; k < n && p + 46 <= u8.length; k += 1) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const methode = v.getUint16(p + 10, true); const tailleComp = v.getUint32(p + 20, true); const taille = v.getUint32(p + 24, true);
    const ln = v.getUint16(p + 28, true); const le = v.getUint16(p + 30, true); const lc = v.getUint16(p + 32, true); const offset = v.getUint32(p + 42, true);
    out.push({ nom: new TextDecoder().decode(u8.subarray(p + 46, p + 46 + ln)), methode, tailleComp, taille, offset }); p += 46 + ln + le + lc;
  }
  return out;
}
async function docZipLire(u8, entree) {
  if (!entree || entree.taille > DOC_IA_MAX) return null; const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); const p = entree.offset;
  if (v.getUint32(p, true) !== 0x04034b50) return null;
  const debut = p + 30 + v.getUint16(p + 26, true) + v.getUint16(p + 28, true); const data = u8.subarray(debut, debut + entree.tailleComp);
  if (entree.methode === 0) return data;
  if (entree.methode !== 8 || typeof DecompressionStream === 'undefined') return null;
  const flux = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const buf = new Uint8Array(await new Response(flux).arrayBuffer()); return buf.length > DOC_IA_MAX ? null : buf;
}
const docXmlEntites = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&#(\d+);/g, (x, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (x, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
// texte d'un document Word (word/document.xml) : paragraphes, tabulations, tableaux (cellules séparées par « | »)
function docxTexte(xml) {
  let s = String(xml || '').replace(/<w:tc[ >][\s\S]*?<\/w:tc>/g, (tc) => `${tc.replace(/<\/w:p>/g, ' / ')}\u0001`);
  s = s.replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<\/w:tr>/g, '\n').replace(/<[^>]+>/g, '');
  return docXmlEntites(s).replace(/( \/ )?\u0001/g, ' | ').replace(/[ \t]*\| *\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// texte d'un document OpenDocument (content.xml)
function odtTexte(xml) {
  let s = String(xml || '').replace(/<table:table-cell[ >][\s\S]*?<\/table:table-cell>/g, (c) => c.replace(/<\/text:(p|h)>(?![\s\S]*<\/text:(p|h)>)/, '').replace(/<\/text:(p|h)>/g, ' / ')).replace(/<text:tab\/>/g, '\t').replace(/<text:line-break\/>/g, '\n').replace(/<text:s(?: text:c="(\d+)")?\/>/g, (x, n) => ' '.repeat(+n || 1));
  s = s.replace(/<\/table:table-cell>/g, ' | ').replace(/<\/table:table-row>/g, '\n').replace(/<\/text:(p|h)>/g, '\n').replace(/<[^>]+>/g, '');
  return docXmlEntites(s).replace(/ \| \n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// document joint (octets) → { ok, texte, genre } ; refusé avec un message clair
async function codifDocTexte(u8, nom) {
  const n = String(nom || 'document'); const t = docTypeOctets(u8);
  if (t === 'cfb') return fail(`« ${n} » est protégé par un mot de passe ou au format Word ancien (.doc) : enregistrez-le en .docx sans mot de passe, ou en PDF.`);
  if (t === 'pdf') return fail(`« ${n} » est un PDF : il se lit dans l’interface.`);
  if (t === 'zip') {
    const E = docZipEntrees(u8); const doc = E.find((e) => e.nom === 'word/document.xml'); const odt = E.find((e) => e.nom === 'content.xml');
    if (!doc && !odt) return fail(`« ${n} » n’est ni un document Word (.docx) ni un document OpenDocument (.odt).`);
    const x = await docZipLire(u8, doc || odt); if (!x) return fail(`« ${n} » n’a pas pu être décompressé.`);
    const xml = new TextDecoder().decode(x); const texte = doc ? docxTexte(xml) : odtTexte(xml);
    return texte ? okr({ texte, genre: doc ? 'docx' : 'odt' }) : fail(`« ${n} » ne contient pas de texte.`);
  }
  const texte = typeof texteDeOctets === 'function' ? texteDeOctets(u8) : new TextDecoder().decode(u8);
  if (/[\u0000-\u0008\u000e-\u001f]/.test(texte.slice(0, 2000))) return fail(`« ${n} » n’est pas un document texte lisible.`);
  return texte.trim() ? okr({ texte: texte.trim(), genre: 'texte' }) : fail(`« ${n} » est vide.`);
}

/* ---------- assistant IA : description globale ou d'un stade, documents ---------- */
// éléments des listes envoyés (identifiant = libellé) : de quoi écrire les tables liées aux cépages, fractions, revendications…
const IA_CODIF_LISTES = ['cepage', 'fraction', 'revendication', 'couleur', 'stade', 'echelle', 'dosageMention'];
const iaCodifListesTexte = (db) => IA_CODIF_LISTES.map((v) => `${v} : ${codifElementsListe(db, v).slice(0, 40).map((e) => `${e.cle} = ${e.libelle}`).join(' ; ') || '—'}`).join('\n');
const IA_CODIF_BRIQUE_PROPS = { type: { type: 'string', maxLength: 20 }, nom: { type: 'string', nullable: true, maxLength: 30 }, valeur: { type: 'string', nullable: true, maxLength: 40 }, champ: { type: 'string', nullable: true, maxLength: 20 },
  chiffres: { type: 'integer', nullable: true, minimum: 1, maximum: 6 }, encodage: { type: 'string', nullable: true, maxLength: 20 }, table: { type: 'string', nullable: true, maxLength: 20 }, sep: { type: 'string', nullable: true, maxLength: 5 }, nv: { type: 'string', nullable: true, maxLength: 10 },
  mode: { type: 'string', nullable: true, maxLength: 20 }, alphabet: { type: 'string', nullable: true, maxLength: 20 }, caracteres: { type: 'string', nullable: true, maxLength: 40 }, depart: { type: 'integer', nullable: true, minimum: 0, maximum: 100000 }, pas: { type: 'integer', nullable: true, minimum: 1, maximum: 1000 },
  raz: { type: 'string', nullable: true, maxLength: 20 }, razParties: { type: 'array', toutOuRien: true, nullable: true, maxItems: 6, items: { type: 'string', maxLength: 30 } }, variable: { type: 'string', nullable: true, maxLength: 30 }, rendu: { type: 'string', nullable: true, maxLength: 20 },
  partie: { type: 'string', nullable: true, maxLength: 30 }, debut: { type: 'integer', nullable: true, minimum: 1, maximum: 40 }, fin: { type: 'integer', nullable: true, minimum: 1, maximum: 40 }, casse: { type: 'string', nullable: true, maxLength: 10 }, sansAccents: { type: 'boolean', nullable: true },
  alnum: { type: 'boolean', nullable: true }, garder: { type: 'integer', nullable: true, minimum: 1, maximum: 40 }, garderDe: { type: 'string', nullable: true, maxLength: 10 }, largeur: { type: 'integer', nullable: true, minimum: 1, maximum: 40 }, remplir: { type: 'string', nullable: true, maxLength: 1 },
  aligne: { type: 'string', nullable: true, maxLength: 10 }, reserver: { type: 'boolean', nullable: true }, defaut: { type: 'string', nullable: true, maxLength: 20 },
  si: { type: 'object', toutOuRien: true, nullable: true, properties: { variable: { type: 'string', maxLength: 40 }, test: { type: 'string', maxLength: 20 }, valeur: { type: 'string', nullable: true, maxLength: 40 }, valeurs: { type: 'array', toutOuRien: true, nullable: true, maxItems: 20, items: { type: 'string', maxLength: 40 } } } } };
const IA_CODIF_BRIQUE_SIMPLE = { type: 'object', toutOuRien: true, required: ['type'], properties: IA_CODIF_BRIQUE_PROPS };
const IA_CODIF_GLOBAL_SCHEMA = { type: 'object', required: ['regles'], properties: {
  regles: { type: 'array', maxItems: Math.max(30, CODIF_STADES.length + 5), // 0.68.0-alpha.3 : au moins le nombre de stades
    items: { type: 'object', required: ['stade', 'briques'], properties: { stade: { type: 'string', maxLength: 40 }, note: { type: 'string', nullable: true, maxLength: 300 },
    briques: { type: 'array', toutOuRien: true, maxItems: 20, items: { type: 'object', toutOuRien: true, required: ['type'], properties: { ...IA_CODIF_BRIQUE_PROPS,
      cas: { type: 'array', toutOuRien: true, nullable: true, maxItems: 10, items: { type: 'object', toutOuRien: true, properties: { si: IA_CODIF_BRIQUE_PROPS.si, briques: { type: 'array', toutOuRien: true, maxItems: 10, items: IA_CODIF_BRIQUE_SIMPLE } } } },
      sinon: { type: 'array', toutOuRien: true, nullable: true, maxItems: 10, items: IA_CODIF_BRIQUE_SIMPLE } } } } } } },
  tables: { type: 'array', nullable: true, maxItems: 20, items: { type: 'object', required: ['code', 'nom'], properties: { code: { type: 'string', maxLength: 10 }, nom: { type: 'string', maxLength: 60 }, source: { type: 'string', nullable: true, maxLength: 30 },
    lignes: { type: 'array', nullable: true, maxItems: 120, items: { type: 'object', properties: { valeur: { type: 'string', nullable: true, maxLength: 60 }, libelle: { type: 'string', nullable: true, maxLength: 80 }, code: { type: 'string', nullable: true, maxLength: 20 } } } } } } },
  remarques: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 300 } } } };
// documents envoyés : texte de chacun borné, total borné
function iaCodifDocsBornes(docs) {
  let reste = DOC_IA_TOTAL_MAX; const out = [];
  (docs || []).filter((d) => d && d.texte).forEach((d) => { if (reste <= 0) return; const t = String(d.texte).slice(0, Math.min(DOC_IA_TEXTE_MAX, reste)); reste -= t.length; out.push({ nom: String(d.nom || 'document').slice(0, 120), texte: t, coupe: t.length < String(d.texte).length }); });
  return out;
}
// o = { description, documents: [{ nom, texte }], stade (vide = toute la chaîne), precedent: briques proposées avant, precision }
function iaCodifGlobalPrompt(db, o) {
  o = o || {}; const codes = iaCodifTablesCodes(db); const st = o.stade ? codifStadeDef(o.stade) : null; const D = iaCodifDocsBornes(o.documents);
  const system = 'Tu aides une cave (Champagne et autres vignobles) à établir la codification des lots, stade par stade, à partir de sa description et de ses procédures. Le code d’un lot est la suite des briques, dans l’ordre. N’utilise que les stades, types, variables et valeurs listés ; une valeur inconnue est refusée. Pour une correspondance (cuvée, marque, dépôt, revendication…), propose une table nouvelle (code N1, N2…) ou utilise une table existante (T1, T2…). Ne propose une règle que pour les stades que les documents ou la description décrivent ; signale dans remarques ce qui est ambigu ou impossible.';
  const stades = (st ? [st] : CODIF_STADES).map((s) => `${s.id} | ${s.label}${s.parent ? ' | peut reprendre le code de l’étape précédente (brique herite)' : ''}`).join('\n');
  const types = `texte (valeur), sep (valeur), date (champ : ${CODIF_DATES.map((x) => x.id).join(', ')} ; chiffres ; encodage : chiffres | champenois | lettres | table + table), millesime (chiffres, sep entre millésimes, nv, mode : tous | majoritaire | premier | dernier ; encodage), compteur (chiffres, alphabet : num | alpha | alphaInv | perso + caracteres, depart, pas, raz : ${CODIF_RAZ.map((x) => x.id).join(' | ')}, razParties = noms de briques : un compteur par combinaison), variable (variable : ${CODIF_VARS.map((x) => x.id).join(', ')} ; rendu : valeur | court | table + table ; sep entre plusieurs valeurs), choix (table choisie à la saisie), herite (mode : tout | partie + partie | position + debut, fin), selon (cas : [{ si, briques }], sinon : [briques] — les briques d’un cas ne sont ni compteur ni selon).
Mise en forme possible : nom, casse (maj | min), sansAccents, alnum (lettres et chiffres seulement), garder + garderDe (debut | fin), largeur + remplir + aligne (gauche | droite), defaut (valeur si inconnue), condition si { variable (identifiant, choix:<code de table> ou partie:<nom>), test (${CODIF_TESTS.map((x) => x.id).join(' | ')}), valeur ou valeurs }.
Table nouvelle : { code: "N1", nom, source: libre (valeur choisie à la saisie) | date | identifiant d’une variable de liste, lignes: [{ valeur (identifiant de l’élément de liste, « id+id » pour une combinaison ; vide pour une table libre), libelle, code }] }.`;
  const texte = [
    st ? `Stade à régler : ${st.id} | ${st.label}` : 'Toute la chaîne : proposer une règle pour chaque stade décrit.',
    o.description ? `Description par la cave :\n${iaDonnee(iarTxt(o.description, 4000), 'description')}` : '',
    o.precision ? `Précision demandée : ${iarTxt(o.precision, 1500)}` : '',
    o.precedent && o.precedent.length ? `Règle proposée avant pour ce stade (à corriger) : ${JSON.stringify(o.precedent).slice(0, 3000)}` : '',
    `Stades (identifiant | nom) :\n${stades}`, `Types de briques : ${types}`,
    `Éléments des listes (identifiant = libellé) :\n${iaCodifListesTexte(db)}`,
    `Tables existantes (code | nom) : ${Object.keys(codes).map((k) => `${k} | ${(codifTable(db, codes[k]) || {}).nom}`).join(' ; ') || 'aucune'}`,
    ...D.map((d, i) => `Document ${i + 1} « ${d.nom} »${d.coupe ? ' (extrait)' : ''} :\n${iaDonnee(d.texte)}`),
    'Réponds par : {"regles": [{"stade": "<identifiant>", "note": "…", "briques": [{"type": "…", …}]}], "tables": [{"code": "N1", "nom": "…", "source": "libre", "lignes": [{"valeur": "", "libelle": "…", "code": "…"}]}], "remarques": ["…"]}',
  ].filter(Boolean).join('\n\n');
  return { system, texte, schema: IA_CODIF_GLOBAL_SCHEMA, nom: 'codification_globale', max: 8000, codes, documents: D.map((d) => ({ nom: d.nom, taille: d.texte.length, coupe: d.coupe })) };
}
// une brique proposée → brique du format de 16u (champs connus seulement) ; tables : T… → existantes, N… → '@N…'
// 0.67.0-alpha.2 (audit des prompts, P0-6) : remise à zéro du compteur lue avec ses synonymes ; inconnue → règle refusée (avant : retirée
// en silence, le compteur ne repartait jamais à 1)
const CODIF_RAZ_SYNONYMES = { jamais: ['jamais', 'aucune', 'aucun', 'never', 'non', 'none', 'continu'], campagne: ['campagne', 'vendange', 'vendanges', 'recolte', 'millesime', 'harvest', 'vintage'],
  annee: ['annee', 'an', 'annuel', 'annuelle', 'civile', 'anneecivile', 'year', 'yearly'], mois: ['mois', 'mensuel', 'mensuelle', 'month', 'monthly'], semaine: ['semaine', 'hebdomadaire', 'hebdo', 'week', 'weekly'], jour: ['jour', 'quotidien', 'quotidienne', 'journalier', 'day', 'daily'] };
function codifRazIa(v) {
  const t = norm(String(v == null ? '' : v)).replace(/[^a-z]/g, ''); if (!t) return '';
  if (CODIF_RAZ.some((x) => x.id === t)) return t;
  return Object.keys(CODIF_RAZ_SYNONYMES).find((k) => CODIF_RAZ_SYNONYMES[k].some((m) => t === m || t === `chaque${m}` || t === `par${m}` || t === `a${m}`)) || '';
}
const IA_CODIF_RAZ_REFUS = 'Remise à zéro du compteur non reconnue : précisez-la (jamais, à chaque vendange, année, mois, semaine ou jour).';
function iaCodifBriqueConv(db, b0, C, N, ign, ou, interne) {
  const type = String((b0 && b0.type) || '').trim(); if (!CODIF_BRIQUES.some((x) => x.id === type)) { ign.push(`${ou} : type « ${type} » inconnu`); return null; }
  if (interne && CODIF_SELON_INTERDITS.includes(type)) { ign.push(`${ou} : ${type} interdit dans un cas`); return null; }
  const tab = (x) => { const s = String(x || '').trim(); if (C[s]) return C[s]; if (N.includes(s)) return `@${s}`; const t = codifTables(db).find((y) => y.id === s || norm(y.nom).trim() === norm(s).trim()); return t ? t.id : ''; };
  const garder = [...IA_CODIF_CHAMPS.commun, 'alnum', ...(IA_CODIF_CHAMPS[type] || [])]; const b = { type };
  garder.forEach((k) => {
    if (k === 'type') return; let v = k === 'tableId' ? b0.table : b0[k]; if (v == null || v === '') return;
    if (IA_CODIF_ENUMS[k] && !IA_CODIF_ENUMS[k].includes(v)) { ign.push(`${ou} : ${k} « ${v} » inconnu`); return; }
    if (k === 'tableId') { v = tab(v); if (!v) { ign.push(`${ou} : table inconnue`); return; } }
    if (k === 'champ' && !CODIF_DATES.some((x) => x.id === v)) { ign.push(`${ou} : élément de date « ${v} » inconnu`); return; }
    if (k === 'variable' && !CODIF_VARS.some((x) => x.id === v)) { ign.push(`${ou} : donnée « ${v} » inconnue`); return; }
    if (k === 'raz') { const r = codifRazIa(v); if (!r) { ign.push(`${ou} : remise à zéro « ${v} » inconnue`); b.razInconnue = String(v).slice(0, 30); return; } v = r; }
    if (k === 'mode' && !(type === 'herite' ? ['tout', 'partie', 'position'] : ['tous', 'majoritaire', 'premier', 'dernier']).includes(v)) return;
    if (k === 'si') { v = iaCodifSiConv(v, C, N); if (!v) return; }
    if (k === 'razParties') v = (Array.isArray(v) ? v : []).map(String);
    b[k] = v;
  });
  if (type === 'date' && b.encodage === 'table' && !b.tableId) delete b.encodage;
  if (type === 'variable' && b.rendu === 'table' && !b.tableId) b.rendu = 'valeur';
  if (type === 'selon') {
    b.cas = (Array.isArray(b0.cas) ? b0.cas : []).map((c, k) => { const si = iaCodifSiConv(c && c.si, C, N); if (!si) { ign.push(`${ou}, cas ${k + 1} : condition illisible`); return null; } return { id: `cas${k + 1}`, si, briques: (c.briques || []).map((x, j) => iaCodifBriqueConv(db, x, C, N, ign, `${ou}, cas ${k + 1}, élément ${j + 1}`, true)).filter(Boolean) }; }).filter(Boolean);
    b.sinon = (Array.isArray(b0.sinon) ? b0.sinon : []).map((x, j) => iaCodifBriqueConv(db, x, C, N, ign, `${ou}, sinon, élément ${j + 1}`, true)).filter(Boolean);
  }
  return b;
}
function iaCodifSiConv(v, C, N) {
  if (!v || typeof v !== 'object') return null;
  const variable = String(v.variable || '').replace(/^choix:([TN]\d+)$/, (x, c) => (C[c] ? `choix:${C[c]}` : N.includes(c) ? `choix:@${c}` : x));
  if (!variable || !CODIF_TESTS.some((x) => x.id === v.test)) return null;
  return { variable, test: v.test, ...(v.valeur != null ? { valeur: String(v.valeur) } : {}), ...(Array.isArray(v.valeurs) ? { valeurs: v.valeurs.map(String) } : {}) };
}
// réponse de l'IA → { propositions: [{ stade, briques, note, ok, msg, source: 'ia' }], tables: [{ cle, nom, source, lignes }], remarques, ignores }
function iaCodifGlobalLire(db, valeur, codes, o) {
  const C = codes || iaCodifTablesCodes(db); const ign = []; const V = valeur || {}; const sources = ['libre', 'date', ...CODIF_VARS.map((x) => x.id)];
  const tables = (V.tables || []).map((t, i) => {
    const code = String(t.code || '').trim(); const nom = String(t.nom || '').trim().slice(0, 60); if (!/^N\d+$/.test(code) || !nom) { ign.push(`table ${i + 1} : code ou nom manquant`); return null; }
    const source = sources.includes(t.source) ? t.source : 'libre'; const E = source !== 'libre' && source !== 'date' ? codifElementsListe(db, source) : [];
    const idDe = (k) => { const s = norm(String(k || '')).trim(); const e = E.find((x) => norm(x.cle) === s || norm(x.libelle).trim() === s); return e ? e.cle : ''; };
    const lignes = (t.lignes || []).map((l) => {
      if (source === 'libre') return String(l.libelle || l.valeur || '').trim() ? { libelle: String(l.libelle || l.valeur).trim().slice(0, 80), code: String(l.code || '') } : null;
      if (source === 'date') return String(l.valeur || '').trim() ? { cle: String(l.valeur).trim(), libelle: String(l.libelle || l.valeur || '').trim(), code: String(l.code || '') } : null;
      const ids = String(l.valeur || '').split('+').map(idDe); if (!ids.length || ids.some((x) => !x)) { ign.push(`table « ${nom} » : valeur « ${l.valeur} » inconnue`); return null; }
      return { cle: ids.length > 1 ? codifCleEnsemble(ids) : ids[0], libelle: String(l.libelle || '').trim() || ids.join(' + '), code: String(l.code || '') };
    }).filter(Boolean);
    const vus = new Set(); const L = lignes.filter((l) => { const k = l.cle || norm(l.libelle); if (vus.has(k)) return false; vus.add(k); return true; });
    return { cle: code, nom, source, lignes: L };
  }).filter(Boolean);
  const N = tables.map((t) => t.cle); const pris = new Set(); const seul = o && o.stade;
  const propositions = (V.regles || []).map((r, i) => {
    const stade = String(r.stade || '').trim(); if (!codifStadeDef(stade) || String(stade).startsWith('op:')) { ign.push(`règle ${i + 1} : stade « ${stade} » inconnu`); return null; }
    if (seul && stade !== seul) { ign.push(`règle ${i + 1} : autre stade que celui demandé (${stade})`); return null; }
    if (pris.has(stade)) { ign.push(`règle ${i + 1} : deuxième règle pour ${stade}, écartée`); return null; } pris.add(stade);
    const briques = (r.briques || []).map((b, j) => iaCodifBriqueConv(db, b, C, N, ign, `${stade}, élément ${j + 1}`, false)).filter(Boolean);
    const razKo = codifBriquesAplat(briques).some((x) => x.razInconnue); codifBriquesAplat(briques).forEach((x) => { delete x.razInconnue; });
    const p = { stade, briques, note: String(r.note || '').slice(0, 300), source: 'ia' }; const c = razKo ? { ok: false, msg: IA_CODIF_RAZ_REFUS } : codifPropositionControle(db, p, tables);
    return { ...p, ok: c.ok, msg: c.ok ? '' : c.msg };
  }).filter(Boolean);
  return { propositions, tables, remarques: (V.remarques || []).map((x) => String(x).slice(0, 300)).filter(Boolean), ignores: ign };
}
