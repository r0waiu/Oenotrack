/* ============ SAUVEGARDE COMPLÈTE PAR MORCEAUX, AVEC EMPREINTE (0.203.0-alpha.1, audit L2-07) ============
   Avant : base et documents dans une seule chaîne de texte — le navigateur en refuse une de plus de 536 millions de caractères, soit
   environ 380 Mo de documents, et l'échec accusait à tort le stockage des documents. Le fichier est maintenant assemblé par morceaux
   (Blob) ; son contenu ne change pas de forme : { …en-tête, db, fichiers: [{ id, nom, mime, taille, b64 }] }, lu par toutes les versions.
   Ajouts, ignorés des versions antérieures : en-tête « empreintes » = { alg: 'SHA-256', db (empreinte du texte de la base), dbOctets (sa
   longueur) } et « sha256 » de chaque document. À la lecture, ces longueurs permettent d'aller à chaque document sans charger tout le
   fichier, et les empreintes disent si le fichier a été abîmé. Sauvegarde sans empreinte (version antérieure) : lue comme avant. */
const SAUV_PAS = 3 * 1024 * 1024; // octets encodés à la fois (multiple de 3 : les morceaux de base64 se suivent sans reste)
const SAUV_TETE_MAX = 64 * 1024; // l'en-tête d'une sauvegarde tient largement dedans
const sauvHex = (u8) => Array.from(u8).map((b) => b.toString(16).padStart(2, '0')).join('');
async function sauvEmpreinte(u8) { try { return sauvHex(new Uint8Array(await chSubtle().subtle.digest('SHA-256', u8))); } catch (e) { return ''; } }
// octets → morceaux de base64 ; chacun devient un Blob : le texte ne reste pas en mémoire
function sauvB64Morceaux(u8) { const L = []; for (let i = 0; i < u8.length; i += SAUV_PAS) L.push(new Blob([chB64(u8.subarray(i, i + SAUV_PAS))])); return L; }
const sauvB64Longueur = (taille) => Math.ceil(num(taille) / 3) * 4;
// fichier complet : head (objet), db (objet), lire(k) → { id, nom, mime, octets } | null pour k = 0 … n - 1, un document à la fois
async function sauvAssembler(head, db, n, lire) {
  const dbBlob = new Blob([JSON.stringify(db)]); const e = await sauvEmpreinte(new Uint8Array(await dbBlob.arrayBuffer()));
  const parts = []; let docs = 0;
  for (let k = 0; k < n; k += 1) {
    const x = await lire(k); if (!x) continue; const u = x.octets; const sha = await sauvEmpreinte(u);
    parts.push(`${docs ? ',' : ''}${JSON.stringify({ id: x.id, nom: x.nom, mime: x.mime || '', taille: u.length, ...(sha ? { sha256: sha } : {}) }).slice(0, -1)},"b64":"`, ...sauvB64Morceaux(u), '"}'); docs += 1;
  }
  const h = { ...head, contenu: { ...(head.contenu || {}), documents: docs }, ...(e ? { empreintes: { alg: 'SHA-256', db: e, dbOctets: dbBlob.size } } : {}) };
  return { blob: new Blob([`${JSON.stringify(h).slice(0, -1)},"db":`, dbBlob, ',"fichiers":[', ...parts, ']}'], { type: 'application/json' }), head: h };
}
/* lecture d'un fichier écrit par sauvAssembler → { texte (sauvegarde sans ses documents), fichiers: [{ id, nom, mime, taille, sha256, lire() → octets }],
   abimes: { base, documents: [noms] } }, ou null : fichier d'une autre forme (version antérieure, fichier remis en page), à lire d'un seul tenant */
async function sauvBlobLire(blob) {
  const u0 = new Uint8Array(await blob.slice(0, SAUV_TETE_MAX).arrayBuffer()); const t0 = new TextDecoder().decode(u0);
  const m = /,"empreintes":(\{"alg":"SHA-256","db":"[0-9a-f]{64}","dbOctets":\d+\}),"db":\{/.exec(t0); if (!m || !/^\{"format":"oenotrack-sauvegarde"/.test(t0)) return null;
  const E = JSON.parse(m[1]); const tete = t0.slice(0, m.index + m[0].length - 1); const d0 = new TextEncoder().encode(tete).length; const d1 = d0 + E.dbOctets; const suite = ',"fichiers":[';
  if ((await blob.slice(d1, d1 + suite.length).text()) !== suite) return null;
  const dbU = new Uint8Array(await blob.slice(d0, d1).arrayBuffer()); const e = await sauvEmpreinte(dbU);
  const abimes = { base: !!e && e !== E.db, documents: [] }; const fichiers = []; let p = d1 + suite.length;
  for (;;) {
    let t = await blob.slice(p, p + 8192).text(); if (t[0] === ']') break; if (t[0] === ',') { p += 1; t = t.slice(1); }
    const i = t.indexOf(',"b64":"'); if (t[0] !== '{' || i < 0) return null; let x; try { x = JSON.parse(`${t.slice(0, i)}}`); } catch (er) { return null; }
    const a = p + new TextEncoder().encode(t.slice(0, i + 8)).length; const b = a + sauvB64Longueur(x.taille); if ((await blob.slice(b, b + 2).text()) !== '"}') return null;
    fichiers.push({ ...x, lire: () => sauvB64Octets(blob, a, b, x.taille) }); p = b + 2;
  }
  return { texte: `${tete}${new TextDecoder().decode(dbU)},"fichiers":[]}`, fichiers, abimes };
}
async function sauvB64Octets(blob, a, b, taille) {
  const u = new Uint8Array(num(taille)); let k = 0; const pas = (SAUV_PAS / 3) * 4;
  for (let i = a; i < b; i += pas) { const x = chDeB64(await blob.slice(i, Math.min(b, i + pas)).text()); if (k + x.length > u.length) throw new Error('document plus long qu’annoncé'); u.set(x, k); k += x.length; }
  if (k !== u.length) throw new Error('document incomplet'); return u;
}
// chaque document relu et comparé à son empreinte : noms des documents abîmés
async function sauvDocumentsControler(fichiers) {
  const L = []; for (const x of (fichiers || [])) { if (!x.sha256) continue; let ok = false; try { const e = await sauvEmpreinte(x.lire ? await x.lire() : chDeB64(x.b64)); ok = !e || e === x.sha256; } catch (er) { ok = false; } if (!ok) { x.abime = true; L.push(x.nom || x.id); } }
  return L;
}
/* sauvegarde qui porte ses empreintes mais que sauvBlobLire ne reconnaît plus (longueur changée, fichier remis en page) : contrôlée d'après
   son contenu relu, jamais acceptée sans le dire → { fichiers, abimes }, ou null (sans empreinte, illisible : le message ordinaire suit) */
async function sauvTexteControler(texte) {
  let j = null; try { j = JSON.parse(texte); } catch (e) { return null; }
  if (!j || j.format !== 'oenotrack-sauvegarde' || !j.db || !j.empreintes || !j.empreintes.db) return null;
  const e = await sauvEmpreinte(new TextEncoder().encode(JSON.stringify(j.db))); const fichiers = (Array.isArray(j.fichiers) ? j.fichiers : []).filter((x) => x && typeof x === 'object');
  return { fichiers, abimes: { base: !!e && e !== j.empreintes.db, documents: await sauvDocumentsControler(fichiers) } };
}
// chiffrement par la clé de l'équipe, même enveloppe que chiffrerTexte (33b), sans passer par une chaîne de texte
async function chiffrerBlob(k, blob) {
  const iv = chAleatoire(12); const entete = { format: CHIFFRE_FORMAT, formatVersion: CHIFFRE_VERSION, appVersion: APP_VERSION, chiffrement: { alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', iter: k.iter, sel: k.sel, cleId: k.cleId }, iv: chB64(iv) };
  const d = await chAes(k.cle, iv, new Uint8Array(await blob.arrayBuffer()), 'chiffrer', new TextEncoder().encode(`${CHIFFRE_FORMAT}|${k.cleId}`));
  return new Blob([`${JSON.stringify(entete).slice(0, -1)},"donnees":"`, ...sauvB64Morceaux(d), '"}'], { type: 'application/json' });
}
// en-tête d'un fichier chiffré → { chiffrement, iv, formatVersion, debut, fin } (place des données), ou null
async function chiffreBlobEntete(blob) {
  const t = await blob.slice(0, 4096).text(); const i = t.indexOf(',"donnees":"'); if (i < 0 || t.indexOf(`"${CHIFFRE_FORMAT}"`) < 0 || (await blob.slice(-2).text()) !== '"}') return null;
  let e; try { e = JSON.parse(`${t.slice(0, i)}}`); } catch (er) { return null; } if (e.format !== CHIFFRE_FORMAT || !e.chiffrement || !e.iv) return null;
  return { ...e, debut: new TextEncoder().encode(t.slice(0, i + 12)).length, fin: blob.size - 2 };
}
async function dechiffrerBlob(k, blob, e) {
  if (num(e.formatVersion) > CHIFFRE_VERSION) throw { chiffre: true, message: 'Fichier chiffré par une version plus récente d’Œnotrack : mettez à jour cet appareil.' };
  if (e.chiffrement.cleId && k.cleId !== e.chiffrement.cleId) throw { chiffre: true, autreCle: true, message: 'Fichier chiffré avec un autre mot de passe (changé depuis ?) : saisissez le mot de passe actuel de l’équipe.' };
  const n = e.fin - e.debut; const q = await blob.slice(e.fin - 2, e.fin).text(); const taille = (n / 4) * 3 - (q === '==' ? 2 : q[1] === '=' ? 1 : 0);
  const u = await sauvB64Octets(blob, e.debut, e.fin, taille); const d = await chAes(k.cle, chDeB64(e.iv), u, 'dechiffrer', new TextEncoder().encode(`${CHIFFRE_FORMAT}|${e.chiffrement.cleId || k.cleId}`));
  return new Blob([d], { type: 'application/json' });
}
// cause d'un échec, dite juste : mémoire ou place de l'appareil, sinon le détail
function sauvErreurMessage(e, octets) {
  if (e && e.chiffre) return e.message; const nom = (e && e.name) || ''; const msg = String((e && e.message) || e || '');
  if (nom === 'RangeError' || nom === 'QuotaExceededError' || nom === 'NotReadableError' || /allocation|out of memory|invalid (string|array) length|too large/i.test(msg)) return `Sauvegarde impossible : ${sauvMo(octets)} Mo de documents, trop pour la mémoire de cet appareil. Refaites-la depuis un ordinateur.`;
  return `Sauvegarde impossible : ${msg.slice(0, 160) || 'erreur inconnue'}`;
}
const sauvMo = (n) => Math.max(1, Math.round(num(n) / 1048576));
