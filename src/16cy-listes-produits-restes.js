/* ============ LISTES DE PRODUITS : LES RESTES (0.182.0-alpha.1) ============
   Listes à imprimer ou à télécharger aussi pour les intrants (16cv, domaine « intrants »), couleurs dans le fichier Excel et sur les listes à
   l'écran, vignettes en planche d'étiquettes autocollantes aux dimensions exactes. Rien de nouveau dans la base, sauf le gabarit de la planche
   gardé avec le modèle de liste (listesProduits[].planche = { cols, lignes, largeur, hauteur, margeHaut, margeGauche, espH, espV, contour }) :
   une version antérieure imprime les vignettes d'avant et le garde. */
// ---------- intrants ----------
const lpFamillesIntrants = () => CATALOGUE_FAMILLES.map((x) => [x[0], x[1]]);
const _lpIntr = new WeakMap();
// valeurs de tous les intrants (celles de leur fiche récapitulative), calculées une fois par base et par jour
function lpIntrantsIndex(db, jour) {
  const c = _lpIntr.get(db); if (c && c.jour === jour) return c.x; const R = getR(db);
  const T = recapIntrants(db, R, RECAP_INTRANTS_COLS.map((k) => k[0]), { inactifs: true, today: jour }); const x = {};
  T.lignes.forEach((l) => { const v = {}; T.cles.forEach((k, i) => { v[k] = l.cells[i]; }); x[l.id] = v; }); _lpIntr.set(db, { jour, x }); return x;
}
function lpValeursIntrant(db, p, jour) {
  const v = lpIntrantsIndex(db, jour)[p.id] || {}; const vide = (s) => (s === '—' ? '' : s || '');
  return { ...v, nature: v.famille || '', famille: v.categorie || '', fournisseur: vide(v.fournisseur), pictos: (p.pictos || []).map((c) => hygLib(HYG_PICTOS, c)).join(', '), epi: lpEpiTexte(p) };
}
const lpStockIntrant = (db, id) => { const R = getR(db); return sum((db.arrivages || []).filter((a) => a && a.produitId === id), (a) => Math.max(0, arrivalRest(R, a))); };
// revendication : pour un intrant, sa règle (autorisé ou non) ; une matière sèche n'en a pas
const lpRevStatut = (db, dom, p, q) => { if (lpDomaine(dom) !== 'intrants') return hygRevStatut(p, q); if (p.categorie === 'sec') return ''; const r = regleEffective(db, p, q); return r ? (r.autorise ? 'partout' : 'interdit') : ''; };

// ---------- fichier Excel avec couleurs (écrit sans bibliothèque : la version libre de SheetJS ne garde pas les fonds) ----------
const XC_CRC = (() => { const T = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } return T; })();
const xcCrc = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i += 1) c = XC_CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// archive zip sans compression : [{ nom, texte }] → octets
function xcZip(F) {
  const enc = new TextEncoder(); const P = []; const C = []; let pos = 0; const u = (n, k) => { const a = []; for (let i = 0; i < k; i += 1) a.push((n >>> (8 * i)) & 255); return a; };
  F.forEach((f) => {
    const nom = enc.encode(f.nom); const d = enc.encode(f.texte); const crc = xcCrc(d); const tete = [...u(20, 2), ...u(0x0800, 2), ...u(0, 2), ...u(0, 2), ...u(0x21, 2), ...u(crc, 4), ...u(d.length, 4), ...u(d.length, 4), ...u(nom.length, 2), ...u(0, 2)];
    C.push({ tete, nom, pos }); const L = Uint8Array.from([0x50, 0x4b, 3, 4, ...tete]); P.push(L, nom, d); pos += L.length + nom.length + d.length;
  });
  const debut = pos; C.forEach((c) => { const L = Uint8Array.from([0x50, 0x4b, 1, 2, ...u(20, 2), ...c.tete, ...u(0, 2), ...u(0, 2), ...u(0, 2), ...u(0, 4), ...u(c.pos, 4)]); P.push(L, c.nom); pos += L.length + c.nom.length; });
  P.push(Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u(C.length, 2), ...u(C.length, 2), ...u(pos - debut, 4), ...u(debut, 4), 0, 0]));
  const out = new Uint8Array(sum(P, (x) => x.length)); let i = 0; P.forEach((x) => { out.set(x, i); i += x.length; }); return out;
}
const xcX = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); // eslint-disable-line no-control-regex
const xcCol = (i) => { let s = ''; let n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - 1 - m) / 26; } return s; };
// classeur : [{ nom, titres, lignes, fonds? ['#rrggbb' | ''] par ligne, colonne? (rang de la seule colonne colorée ; absent = toute la ligne),
// bandes? ['#rrggbb' | ''] par ligne + colonneBande (0.202.0-alpha.1 : couleur du bandeau dans cette colonne, par-dessus le fond de la ligne) }] → octets .xlsx
function xlsxCouleurs(feuilles) {
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'; const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'; const T = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const H = uniq(feuilles.flatMap((f) => [...(f.fonds || []), ...(f.bandes || [])].map((h) => impHex(h)).filter(Boolean))); const st = (h) => { const k = impHex(h); return k ? 2 + H.indexOf(k) : 0; };
  const pris = new Set(); const noms = feuilles.map((f) => { const b = String(f.nom || 'Feuille').replace(/[:\\/?*[\]]/g, ' ').slice(0, 28).trim() || 'Feuille'; let n = b; while (pris.has(n.toLowerCase())) n += '_'; pris.add(n.toLowerCase()); return n; });
  const cel = (v, r, c, s) => { const ref = `${xcCol(c)}${r}`; const a = s ? ` s="${s}"` : ''; if (v === '' || v == null) return s ? `<c r="${ref}"${a}/>` : ''; return typeof v === 'number' && Number.isFinite(v) ? `<c r="${ref}"${a}><v>${v}</v></c>` : `<c r="${ref}"${a} t="inlineStr"><is><t xml:space="preserve">${xcX(v)}</t></is></c>`; };
  const feuille = (f) => { const L = f.lignes || []; const larg = f.titres.map((h, i) => clamp(Math.max(String(h).length, ...L.slice(0, 60).map((x) => Math.max(...String(x[i] ?? '').split('\n').map((y) => y.length)))) + 2, 10, 50));
    return `${T}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${f.titres.map((h, i) => cel(h, 1, i, 1)).join('')}</row>${L.map((x, k) => { const s = st((f.fonds || [])[k]); return `<row r="${k + 2}">${f.titres.map((_, i) => cel(x[i], k + 2, i, (f.bandes && f.colonneBande === i && st(f.bandes[k])) || (s && (f.colonne == null || f.colonne === i) ? s : 0))).join('')}</row>`; }).join('')}</sheetData></worksheet>`; };
  const styles = `${T}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="${2 + H.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${H.map((h) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${h.slice(1).toUpperCase()}"/><bgColor indexed="64"/></patternFill></fill>`).join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${2 + H.length}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>${H.map((h, i) => `<xf numFmtId="0" fontId="0" fillId="${2 + i}" borderId="0" xfId="0" applyFill="1"/>`).join('')}</cellXfs></styleSheet>`;
  return xcZip([
    { nom: '[Content_Types].xml', texte: `${T}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${feuilles.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
    { nom: '_rels/.rels', texte: `${T}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nom: 'xl/workbook.xml', texte: `${T}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${noms.map((n, i) => `<sheet name="${xcX(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
    { nom: 'xl/_rels/workbook.xml.rels', texte: `${T}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${feuilles.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${feuilles.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
    { nom: 'xl/styles.xml', texte: styles }, ...feuilles.map((f, i) => ({ nom: `xl/worksheets/sheet${i + 1}.xml`, texte: feuille(f) })),
  ]);
}
// ---------- vignettes en planche d'étiquettes ----------
// pages de la planche : cases vides d'abord (planche entamée), puis une étiquette par exemplaire
function lpPlanchePages(ids, gabarit, debut, copies) {
  const P = etiqPersoMise(gabarit); const n = Math.max(1, Math.min(50, Math.round(num(copies)) || 1)); const vides = Math.max(0, Math.min(P.parPage - 1, (Math.round(num(debut)) || 1) - 1));
  const C = [...Array(vides).fill(null), ...ids.flatMap((id) => Array(n).fill(id))]; const out = []; for (let i = 0; i < C.length; i += P.parPage) out.push(C.slice(i, i + P.parPage)); return out;
}
// ---------- couleur sur les listes à l'écran (choix de l'appareil) ----------
function cpEcran(db, dom, param, P) {
  const c = cpReglageNorm(lpDomaine(dom), { param }); if (!c.param) return null; const par = {}; P.forEach((p) => { par[p.id] = cpDe(db, lpDomaine(dom), p, c); });
  return { c, par, legende: cpLegende(db, lpDomaine(dom), Object.values(par), c) };
}
