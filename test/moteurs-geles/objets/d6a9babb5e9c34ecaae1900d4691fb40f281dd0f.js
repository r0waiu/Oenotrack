/* ============ TEXTE DES DOCUMENTS SUR CET APPAREIL : recherche dans les PDF (0.183.0-alpha.1) ============
   Le texte des documents joints (PDF qui contiennent du texte, .docx, .odt, texte) est lu SUR L'APPAREIL et gardé dans une base IndexedDB à
   part (« oenotrack-docs-texte »), chiffré par le coffre comme les documents eux-mêmes ; jamais dans la base, la synchronisation ni les
   sauvegardes. Trois réglages de l'appareil (DOCS_TEXTE_CLE) :
     - « demande » (absent) : rien n'est lu avant un geste (« Lire le texte des documents ») ;
     - « auto » : les documents nouveaux sont lus pendant les temps morts ;
     - « non » : rien n'est lu ni cherché, ce qui avait été lu est effacé.
   Jamais lus : documents archivés, documents signalés par la garde, documents gardés seulement dans le dossier relié (aucun téléchargement).
   Un PDF scanné n'a pas de texte : il est noté « sans texte » et reste trouvé par son nom. Interface : 45c-docs-texte.jsx. */
const DOCS_TEXTE_CLE = 'oenotrack-docs-texte';
const DOCS_TEXTE_MODES = [['demande', 'À ma demande seulement'], ['auto', 'Automatiquement, pendant les temps morts'], ['non', 'Jamais']];
const DOCS_TEXTE_MAX = 200000; // caractères gardés par document
const DOCS_TEXTE_PAGES = 80; // pages lues par PDF
const DOCS_TEXTE_MIN = 3; // caractères cherchés au moins
const docsTexteModeNorm = (v) => (v === 'auto' || v === 'non' ? v : 'demande');
// ligatures et casse : « Œ » trouvé par « oe » ; même pliage pour le texte et la recherche
const docsTextePli = (t) => norm(t).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’‘]/g, "'");
const docsTexteNet = (t) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DOCS_TEXTE_MAX);
// un document dont le texte se lit : ni archivé, ni signalé, PDF ou document texte
function docsTexteLisible(d) {
  if (!d || !d.id || d.archive || (d.garde && d.garde.statut === 'suspect')) return false;
  const m = String(d.mime || '').toLowerCase(); const n = String(d.nom || '').toLowerCase();
  if (/^image\//.test(m) || /\.(png|jpe?g|webp|gif|heic|svg)$/.test(n)) return false;
  return /pdf|text\/|opendocument\.text|wordprocessingml/.test(m) || /\.(pdf|txt|csv|docx|odt)$/.test(n);
}
// a = { lus: Set des documents déjà lus, locaux: Set des documents présents dans le navigateur }
function docsTexteEtat(db, a) {
  const lus = (a && a.lus) || new Set(); const loc = (a && a.locaux) || new Set(); const L = ((db && db.docs) || []).filter(docsTexteLisible);
  const aLire = L.filter((d) => !lus.has(d.id) && loc.has(d.id)).map((d) => d.id);
  return { lisibles: L.length, lus: L.filter((d) => lus.has(d.id)).length, aLire, distants: L.filter((d) => !lus.has(d.id) && !loc.has(d.id)).length };
}
// textes gardés de documents que la base ne cite plus, ou qu'il ne faut plus lire (archivés, signalés)
function docsTexteOrphelins(cles, db) { const ok = new Set(((db && db.docs) || []).filter(docsTexteLisible).map((d) => d.id)); return (cles || []).filter((k) => !ok.has(k)); }
// passage du texte autour du premier mot trouvé
function docsTexteExtrait(texte, mot, large) {
  const t = String(texte || ''); const w = large || 60; let plie = ''; const pos = [];
  for (let i = 0; i < t.length; i += 1) { const p = docsTextePli(t[i]); for (let k = 0; k < p.length; k += 1) pos.push(i); plie += p; if (plie.length >= mot.length && plie.endsWith(mot)) break; }
  if (!plie.endsWith(mot)) return ''; const j = pos[plie.length - mot.length];
  let a = Math.max(0, j - w); let b = Math.min(t.length, j + mot.length + w); if (a > 0) { const e = t.indexOf(' ', a); if (e >= 0 && e < j) a = e + 1; } if (b < t.length) { const e = t.lastIndexOf(' ', b); if (e > j + mot.length) b = e; }
  return `${a > 0 ? '… ' : ''}${t.slice(a, b)}${b < t.length ? ' …' : ''}`;
}
// textes : Map id → { t (texte), p (texte plié) } ; tous les mots doivent y être ; voir(module) : modules ouverts à la personne
function docsTexteChercher(db, textes, q, opts) {
  const o = opts || {}; const mots = docsTextePli(q).trim().split(/\s+/).filter(Boolean); if (!textes || !textes.size || mots.join('').length < DOCS_TEXTE_MIN) return [];
  const sauf = new Set(o.sauf || []); const out = [];
  ((db && db.docs) || []).forEach((d) => {
    if (!docsTexteLisible(d) || sauf.has(d.id)) return; const x = textes.get(d.id); if (!x || !x.p || !mots.every((m) => x.p.includes(m))) return;
    if (typeof o.voir === 'function' && !docModulesDe(db, d).some((m) => o.voir(m))) return;
    const plein = mots.join(' '); const exact = x.p.includes(plein); out.push({ type: 'doc', id: d.id, titre: docNom(d), sous: docCibleNom(db, d), date: d.date || '', mot: exact ? plein : mots.slice().sort((a, b) => b.length - a.length)[0], exact, x });
  });
  return out.sort((a, b) => Number(b.exact) - Number(a.exact) || String(b.date).localeCompare(String(a.date)) || frCompareNum(a.titre, b.titre)).slice(0, o.max || DOCS_CHERCHER_MAX)
    .map(({ x, mot, exact, ...r }) => ({ ...r, extrait: docsTexteExtrait(x.t, mot, o.large) }));
}
// phrase d'état (réglages)
function docsTexteResume(e, sansTexte) {
  const L = [`${e.lus} document(s) lu(s) sur ${e.lisibles}`]; if (sansTexte) L.push(`${sansTexte} sans texte (document scanné)`);
  if (e.aLire.length) L.push(`${e.aLire.length} à lire`); if (e.distants) L.push(`${e.distants} absent(s) de cet appareil : pas lu(s)`); return L;
}
